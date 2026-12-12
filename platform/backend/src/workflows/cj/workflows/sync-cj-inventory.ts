import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { updateInventoryLevelsWorkflow } from "@medusajs/medusa/core-flows"
import { fetchCjStocksStep } from "../steps/fetch-cj-stocks"
import { loadCjVariantsForSyncStep } from "../steps/load-cj-variants-for-sync"
import { updateCjVariantsSyncStep } from "../steps/update-cj-variants-sync"

export type SyncCjInventoryInput = { limit?: number; offset?: number }

export type SyncCjInventoryOutput = {
  checked: number
  updated: number
  failed: number
  /** Varianti senza livello di magazzino in Medusa: giacenza registrata solo nel modulo CJ. */
  without_inventory_level: number
  quota_exhausted: boolean
  /** true se il blocco era l'ultimo (meno varianti del limite). */
  done: boolean
  errors: { cj_vid: string; error: string }[]
}

/**
 * Sincronizza le giacenze di un blocco di varianti CJ: legge da CJ (con limite
 * di velocità), aggiorna i livelli di magazzino Medusa e la data di sincronizzazione.
 * Pensato per essere chiamato a blocchi dal job (scalabile su cataloghi grandi).
 */
export const syncCjInventoryWorkflow = createWorkflow("sync-cj-inventory", function (input: SyncCjInventoryInput) {
  const batch = transform(input, (i) => ({
    limit: Math.min(Math.max(Math.floor(i.limit ?? 100), 1), 500),
    offset: Math.max(Math.floor(i.offset ?? 0), 0),
  }))
  const loaded = loadCjVariantsForSyncStep(batch)
  const fetched = fetchCjStocksStep(transform(loaded, (l) => ({ variants: l.variants })))

  const plan = transform({ loaded, fetched, batch }, (data) => {
    const byId = new Map(data.loaded.variants.map((v) => [v.cj_variant_id, v]))
    const levelUpdates = data.fetched.results.flatMap((r) => {
      const v = byId.get(r.cj_variant_id)
      return v?.has_level && v.inventory_item_id && data.loaded.location_id
        ? [{ inventory_item_id: v.inventory_item_id, location_id: data.loaded.location_id, stocked_quantity: r.stock }]
        : []
    })
    const summary: SyncCjInventoryOutput = {
      checked: data.loaded.variants.length,
      updated: data.fetched.results.length,
      failed: data.fetched.failed.length,
      without_inventory_level: data.fetched.results.length - levelUpdates.length,
      quota_exhausted: data.fetched.quota_exhausted,
      done: data.loaded.variants.length < data.batch.limit,
      errors: data.fetched.failed.slice(0, 20),
    }
    return {
      levelUpdates,
      cjUpdates: data.fetched.results.map((r) => ({ id: r.cj_variant_id, last_known_stock: r.stock })),
      previous: data.loaded.variants.map((v) => ({
        id: v.cj_variant_id,
        last_known_stock: v.previous_stock,
        last_synced_at: v.previous_synced_at,
      })),
      summary,
    }
  })

  when("sync-cj-inventory-has-levels", plan, (p) => p.levelUpdates.length > 0).then(() => {
    updateInventoryLevelsWorkflow.runAsStep({ input: transform(plan, (p) => ({ updates: p.levelUpdates })) })
  })

  updateCjVariantsSyncStep(transform(plan, (p) => ({ updates: p.cjUpdates, previous: p.previous })))

  return new WorkflowResponse(transform(plan, (p) => p.summary))
})
