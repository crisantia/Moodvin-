import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { IPromotionModuleService } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { offersByProduct, type OfferProductLike, type OfferPromotionLike } from "../../../utils/product-offers"
import type { StoreOffersParamsType } from "./validators"

/** Relazioni che servono per capire a quali prodotti si applica una promozione. */
const PROMOTION_RELATIONS = [
  "campaign",
  "rules",
  "rules.values",
  "application_method",
  "application_method.target_rules",
  "application_method.target_rules.values",
  "application_method.buy_rules",
  "application_method.buy_rules.values",
]

/**
 * GET /store/offers?product_ids=a,b&currency_code=eur&region_id=reg_…
 * Etichette offerta ("3x2", "-20%") delle promozioni AUTOMATICHE attive per
 * ogni prodotto. Le promozioni con codice non escono mai (i codici sono segreti).
 * Logica in utils/product-offers.ts.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { product_ids, currency_code, region_id, country_code } = req.validatedQuery as unknown as StoreOffersParamsType
  const promotionService = req.scope.resolve<IPromotionModuleService>(Modules.PROMOTION)

  const promotions = await promotionService.listPromotions(
    { is_automatic: true, status: ["active"] },
    { relations: PROMOTION_RELATIONS, take: null }
  )

  let products: OfferProductLike[] = product_ids.map((id) => ({ id }))
  if (promotions.length) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "collection_id", "type_id", "categories.id", "tags.id"],
      filters: { id: product_ids },
    })
    products = data.map((p) => ({
      id: p.id,
      collection_id: p.collection_id ?? null,
      type_id: p.type_id ?? null,
      category_ids: (p.categories ?? []).flatMap((c) => (c ? [c.id] : [])),
      tag_ids: (p.tags ?? []).flatMap((t) => (t ? [t.id] : [])),
    }))
  }

  const offers = offersByProduct(promotions as unknown as OfferPromotionLike[], products, {
    now: new Date(),
    currency_code,
    region_id,
    country_code,
  })
  res.json({ offers: Object.fromEntries(product_ids.map((id) => [id, offers[id] ?? []])) })
}
