import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PRICE_HISTORY_MODULE, type PriceHistoryModuleService } from "../../../../modules/price-history"
import { lowestPriorPrice, type PriceRecord, productLowestPrior } from "../../../../utils/price-history"
import type { StorePriceHistoryLowestParamsType } from "../validators"

/**
 * GET /store/price-history/lowest?variant_ids=a,b&product_ids=p&currency_code=eur&days=30
 * Prezzo più basso dei `days` giorni precedenti il prezzo attuale (Omnibus),
 * per variante e/o per prodotto (variante più economica). null = storia insufficiente.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { variant_ids = [], product_ids = [], currency_code, days } =
    req.validatedQuery as unknown as StorePriceHistoryLowestParamsType

  const variantsByProduct = new Map<string, string[]>()
  if (product_ids.length) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "variants.id"],
      filters: { id: product_ids },
    })
    for (const p of products) variantsByProduct.set(p.id, (p.variants ?? []).map((v) => v!.id))
  }

  const allVariantIds = [...new Set([...variant_ids, ...[...variantsByProduct.values()].flat()])]
  const historyByVariant = new Map<string, PriceRecord[]>()
  if (allVariantIds.length) {
    // Basta la storia recente: finestra + l'ultimo prezzo in vigore prima (anche se vecchio).
    const rows = await req.scope
      .resolve<PriceHistoryModuleService>(PRICE_HISTORY_MODULE)
      .listPriceHistories({ variant_id: allVariantIds, currency_code }, { order: { recorded_at: "ASC" }, take: null })
    for (const row of rows) {
      const list = historyByVariant.get(row.variant_id) ?? []
      list.push({ amount: Number(row.amount), recorded_at: row.recorded_at })
      historyByVariant.set(row.variant_id, list)
    }
  }

  res.json({
    currency_code,
    days,
    lowest: Object.fromEntries(variant_ids.map((id) => [id, lowestPriorPrice(historyByVariant.get(id) ?? [], days)])),
    products: Object.fromEntries(
      product_ids.map((id) => [id, productLowestPrior(variantsByProduct.get(id) ?? [], historyByVariant, days)])
    ),
  })
}
