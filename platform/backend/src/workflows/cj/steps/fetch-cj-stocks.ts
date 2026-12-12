import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import { CjApiError } from "../../../modules/cj-dropshipping/lib/errors"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import { stockForCountry } from "../../../utils/cj/import-helpers"
import { stockIn } from "../../../utils/cj/product-mapper"
import type { CjVariantToSync } from "./load-cj-variants-for-sync"

export type CjStockResult = { cj_variant_id: string; stock: number }

/**
 * Giacenze da CJ. Le varianti dello stesso prodotto si leggono con una sola
 * chiamata per prodotto (10 punti invece di 10 per variante); le varianti senza
 * pid usano la chiamata per variante. L'errore di un prodotto non ferma gli
 * altri; con la quota giornaliera finita ci si ferma subito. Sola lettura.
 */
export const fetchCjStocksStep = createStep(
  "fetch-cj-stocks",
  async (input: { variants: CjVariantToSync[] }, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const client = await cj.getClient()
    const results: CjStockResult[] = []
    const failed: { cj_vid: string; error: string }[] = []
    let quotaExhausted = false

    const byPid = new Map<string, CjVariantToSync[]>()
    const withoutPid: CjVariantToSync[] = []
    for (const v of input.variants) {
      if (v.cj_pid) byPid.set(v.cj_pid, [...(byPid.get(v.cj_pid) ?? []), v])
      else withoutPid.push(v)
    }

    const fail = (variants: CjVariantToSync[], error: unknown) => {
      if (error instanceof CjApiError && error.isQuotaExhausted) {
        quotaExhausted = true
        return
      }
      const message = error instanceof Error ? error.message : String(error)
      failed.push(...variants.map((v) => ({ cj_vid: v.cj_vid, error: message })))
    }

    for (const [pid, variants] of byPid) {
      if (quotaExhausted) break
      try {
        const inventories = await client.getInventoryByPid(pid)
        for (const v of variants) {
          if (inventories[v.cj_vid]) {
            results.push({ cj_variant_id: v.cj_variant_id, stock: stockIn({ ...v, vid: v.cj_vid, pid, variantSellPrice: 0, inventories: inventories[v.cj_vid] }, v.from_country_code) })
          } else {
            failed.push({ cj_vid: v.cj_vid, error: "Variante non più presente su CJ" })
          }
        }
      } catch (error) {
        fail(variants, error)
      }
    }

    for (const v of withoutPid) {
      if (quotaExhausted) break
      try {
        results.push({ cj_variant_id: v.cj_variant_id, stock: stockForCountry(await client.getStockByVid(v.cj_vid), v.from_country_code) })
      } catch (error) {
        fail([v], error)
      }
    }

    return new StepResponse({ results, failed, quota_exhausted: quotaExhausted })
  }
)
