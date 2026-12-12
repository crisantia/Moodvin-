import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { cjLines, mapCjOrderStatus, mapOrderToCj } from "../../../utils/cj/order-mapper"
import { placementDecision, type PlacementDecision } from "../../../utils/cj/order-sync"
import { chooseCjLogisticStep } from "../steps/choose-cj-logistic"
import { createCjRemoteOrderStep } from "../steps/create-cj-remote-order"
import { getCjOptionsStep } from "../steps/get-cj-options"
import { linkCjOrderToOrderStep } from "../steps/link-cj-order-to-order"
import { loadCjOrderContextStep } from "../steps/load-cj-order-context"
import { updateCjOrderRecordStep } from "../steps/update-cj-order-record"
import { upsertCjOrderPendingStep } from "../steps/upsert-cj-order-pending"

export type PlaceCjOrderInput = { order_id: string }

export type PlaceCjOrderResult = {
  decision: PlacementDecision
  cj_order_record_id?: string
  cj_order_id?: string
}

/**
 * Invia a CJ la parte dropshipping di un ordine (pattern Saga): ogni step che
 * scrive ha una compensazione, quindi un errore a metà non lascia stati parziali.
 *
 * 1. legge ordine, varianti CJ e invio precedente  → decide se inviare (idempotenza)
 * 2. sceglie il corriere e prepara l'ordine CJ (validazione indirizzo prima di scrivere)
 * 3. prenota il record cj_order ("pending")       ↺ elimina/ripristina
 * 4. crea l'ordine su CJ                           ↺ elimina l'ordine CJ non pagato
 * 5. salva id CJ, stato e importi                  ↺ ripristina i valori
 * 6. collega ordine ↔ ordine CJ                    ↺ rimuove il link
 */
export const placeCjOrderWorkflow = createWorkflow("place-cj-order", (input: PlaceCjOrderInput) => {
  const context = loadCjOrderContextStep(input)

  const plan = transform({ context }, ({ context }) => {
    const lines = cjLines(context.order, context.vidByVariantId)
    return {
      decision: placementDecision(lines.length > 0, context.existing),
      lines: lines.map(({ vid, quantity }) => ({ vid, quantity })),
    }
  })

  const placed = when("cj-order-should-be-placed", plan, (p) => p.decision === "place").then(() => {
    const logisticName = chooseCjLogisticStep(
      transform({ context, plan }, ({ context, plan }) => ({
        fromCountryCode: context.fromCountryCode,
        toCountryCode: context.order.shipping_address?.country_code ?? "",
        zip: context.order.shipping_address?.postal_code,
        products: plan.lines,
      }))
    )
    const options = getCjOptionsStep()

    // Si costruisce (e valida) l'ordine CJ prima di scrivere qualsiasi cosa.
    const cjInput = transform({ context, logisticName, options }, ({ context, logisticName, options }) =>
      mapOrderToCj(context.order, {
        vidByVariantId: context.vidByVariantId,
        logisticName,
        fromCountryCode: context.fromCountryCode,
        autoPay: options.autoPay,
        sandbox: options.sandbox,
      })!
    )

    const record = upsertCjOrderPendingStep(
      transform({ context, logisticName, options }, ({ context, logisticName, options }) => ({
        order_number: context.order.id,
        logistic_name: logisticName,
        sandbox: options.sandbox,
        existing: context.existing,
      }))
    )

    const created = createCjRemoteOrderStep(cjInput)

    updateCjOrderRecordStep(
      transform({ record, created }, ({ record, created }) => ({
        id: record.id,
        cj_order_id: created.orderId || record.cj_order_id || null,
        status: created.alreadyExisted ? "created" : mapCjOrderStatus(created.orderStatus) ?? "created",
        cj_status: created.orderStatus ?? null,
        product_amount_usd: created.productAmount != null ? Number(created.productAmount) : null,
        postage_amount_usd: created.postageAmount != null ? Number(created.postageAmount) : null,
        last_error: null,
      }))
    )

    linkCjOrderToOrderStep(
      transform({ context, record }, ({ context, record }) => ({ order_id: context.order.id, cj_order_id: record.id }))
    )

    return transform({ record, created }, ({ record, created }) => ({
      cj_order_record_id: record.id,
      cj_order_id: created.orderId || undefined,
    }))
  })

  return new WorkflowResponse(
    transform({ plan, placed }, ({ plan, placed }): PlaceCjOrderResult => ({ decision: plan.decision, ...(placed ?? {}) }))
  )
})
