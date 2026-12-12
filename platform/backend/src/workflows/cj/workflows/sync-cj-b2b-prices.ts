import { ProductVariantWorkflowEvents } from "@medusajs/framework/utils"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { computeCjB2bPricesStep } from "../steps/compute-cj-b2b-prices"
import { upsertCjB2bPricesStep } from "../steps/upsert-cj-b2b-prices"

export type SyncCjB2bPricesInput = { variant_ids?: string[]; product_ids?: string[] }

/**
 * Allinea il listino B2B (prezzi aziende) ai prezzi B2C e allo sconto B2B delle
 * regole. Idempotente: tocca solo i prezzi che cambiano e avvisa (evento
 * product-variant.updated) solo per quelle varianti.
 */
export const syncCjB2bPricesWorkflow = createWorkflow("sync-cj-b2b-prices", function (input: SyncCjB2bPricesInput) {
  const computed = computeCjB2bPricesStep(
    transform(input, (i) => ({ variant_ids: i.variant_ids ?? null, product_ids: i.product_ids ?? null }))
  )
  const result = upsertCjB2bPricesStep(transform(computed, (c) => ({ targets: c.targets })))
  emitEventStep({
    eventName: ProductVariantWorkflowEvents.UPDATED,
    data: transform(result, (r) => r.changed_variant_ids.map((id) => ({ id }))),
  })
  return new WorkflowResponse(transform(result, (r) => ({ b2b_updated: r.changed_variant_ids.length, price_list_id: r.price_list_id })))
})
