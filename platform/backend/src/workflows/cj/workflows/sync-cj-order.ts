import { createOrderFulfillmentWorkflow, createOrderShipmentWorkflow } from "@medusajs/medusa/core-flows"
import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { needsShipment, planCjOrderUpdate, trackingUrl } from "../../../utils/cj/order-sync"
import { fetchCjOrderDetailStep } from "../steps/fetch-cj-order-detail"
import { loadCjShipmentContextStep } from "../steps/load-cj-shipment-context"
import { updateCjOrderRecordStep } from "../steps/update-cj-order-record"

export type SyncCjOrderInput = { id: string }

/**
 * Sincronizza un ordine CJ (usato dal job periodico e dai webhook):
 *
 * 1. legge lo stato da CJ e aggiorna il record (lo stato non torna mai indietro)  ↺ ripristina
 * 2. al primo numero di tracking crea in Medusa la spedizione delle righe CJ
 *    (fulfillment + shipment con il tracking: il cliente riceve l'avviso)       ↺ core-flows
 * 3. salva l'id della spedizione: la volta dopo non se ne crea un'altra         ↺ ripristina
 */
export const syncCjOrderWorkflow = createWorkflow("sync-cj-order", (input: SyncCjOrderInput) => {
  const { record, detail } = fetchCjOrderDetailStep(input)

  const update = transform({ record, detail }, ({ record, detail }) => (detail ? planCjOrderUpdate(record, detail) : null))

  when("cj-order-changed", update, (u) => !!u).then(() => {
    updateCjOrderRecordStep(transform({ record, update }, ({ record, update }) => ({ id: record.id, ...update! })))
  })

  const current = transform({ record, update }, ({ record, update }) => ({ ...record, ...(update ?? {}) }))
  const shipment = loadCjShipmentContextStep(transform({ record }, ({ record }) => ({ order_id: record.order_number })))

  const plan = transform({ current, shipment }, ({ current, shipment }) => {
    const due = needsShipment(current)
    return {
      create: due && shipment.items.length > 0,
      markExisting: due && shipment.items.length === 0 && !!shipment.existing_fulfillment_id,
    }
  })

  when("cj-order-needs-shipment", plan, (p) => p.create).then(() => {
    const label = transform({ current }, ({ current }) => ({
      tracking_number: current.tracking_number!,
      tracking_url: trackingUrl(current.tracking_number!),
      label_url: trackingUrl(current.tracking_number!),
    }))

    const fulfillment = createOrderFulfillmentWorkflow.runAsStep({
      input: transform({ shipment }, ({ shipment }) => ({
        order_id: shipment.order_id,
        items: shipment.items,
        location_id: shipment.location_id,
        metadata: { source: "cjdropshipping" },
      })),
    })

    createOrderShipmentWorkflow.runAsStep({
      input: transform({ shipment, fulfillment, label }, ({ shipment, fulfillment, label }) => ({
        order_id: shipment.order_id,
        fulfillment_id: fulfillment.id,
        items: shipment.items,
        labels: [label],
      })),
    })

    updateCjOrderRecordStep(
      transform({ current, fulfillment }, ({ current, fulfillment }) => ({ id: current.id, fulfillment_id: fulfillment.id }))
    ).config({ name: "save-cj-fulfillment-id" })
  })

  // Righe già evase a mano dall'operatore: si registra la spedizione esistente e ci si ferma.
  when("cj-order-fulfilled-manually", plan, (p) => p.markExisting).then(() => {
    updateCjOrderRecordStep(
      transform({ current, shipment }, ({ current, shipment }) => ({
        id: current.id,
        fulfillment_id: shipment.existing_fulfillment_id,
      }))
    ).config({ name: "mark-cj-fulfilled-manually" })
  })

  return new WorkflowResponse(transform({ current, plan }, ({ current, plan }) => ({ ...current, shipment_created: plan.create })))
})
