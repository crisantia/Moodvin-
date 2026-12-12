import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import { loadCjVariantPricesStep, type CjPriceUpdate } from "../steps/load-cj-variant-prices"
import { setCjManualPriceStep } from "../steps/set-cj-manual-price"
import { syncCjB2bPricesWorkflow } from "./sync-cj-b2b-prices"

export type UpdateCjVariantPricesInput = {
  updates: CjPriceUpdate[]
  /** Varianti di cui riallineare il prezzo B2B (predefinito: quelle aggiornate). */
  b2b_variant_ids?: string[]
}

/**
 * Aggiorna i prezzi base in euro (IVA inclusa) di più varianti CJ in un'unica
 * transazione (o tutti o nessuno), segna quali sono manuali e riallinea il
 * listino B2B. Il flusso core emette product-variant.updated: lo storefront
 * svuota la cache e l'indice di ricerca si aggiorna.
 */
export const updateCjVariantPricesWorkflow = createWorkflow(
  "update-cj-variant-prices",
  function (input: UpdateCjVariantPricesInput) {
    const prepared = loadCjVariantPricesStep(transform(input, (i) => ({ updates: i.updates })))
    updateProductVariantsWorkflow.runAsStep({ input: transform(prepared, (p) => ({ product_variants: p.product_variants })) })
    setCjManualPriceStep(transform(input, (i) => ({ flags: i.updates.map((u) => ({ variant_id: u.variant_id, manual: u.manual })) })))
    const b2b = syncCjB2bPricesWorkflow.runAsStep({
      input: transform(input, (i) => ({
        variant_ids: [...new Set([...(i.b2b_variant_ids ?? []), ...i.updates.map((u) => u.variant_id)])],
      })),
    })
    return new WorkflowResponse(
      transform({ prepared, b2b }, (d) => ({ updated: d.prepared.product_variants.length, b2b_updated: d.b2b.b2b_updated }))
    )
  }
)
