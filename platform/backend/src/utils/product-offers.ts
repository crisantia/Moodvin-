/**
 * Etichette offerta ("3x2", "-20%", "-5 €") per le promozioni automatiche di
 * Medusa. Funzione pura, testata in __tests__/product-offers.unit.spec.ts.
 *
 * Regole prudenti: un'etichetta si mostra solo se la promozione vale di sicuro
 * per chiunque guardi il prodotto. Mai promozioni con codice (i codici sono
 * segreti), mai condizioni che lo storefront non conosce (gruppo clienti,
 * canale di vendita…).
 */

export type OfferRuleLike = {
  attribute?: string | null
  operator?: string | null
  values?: ({ value?: string | null } | null)[] | null
}

export type OfferPromotionLike = {
  id: string
  type?: string | null
  status?: string | null
  is_automatic?: boolean | null
  campaign?: { starts_at?: Date | string | null; ends_at?: Date | string | null } | null
  rules?: (OfferRuleLike | null)[] | null
  application_method?: {
    type?: string | null
    target_type?: string | null
    allocation?: string | null
    value?: number | string | null
    currency_code?: string | null
    apply_to_quantity?: number | null
    buy_rules_min_quantity?: number | null
    target_rules?: (OfferRuleLike | null)[] | null
    buy_rules?: (OfferRuleLike | null)[] | null
  } | null
}

export type OfferProductLike = {
  id: string
  category_ids?: string[]
  collection_id?: string | null
  type_id?: string | null
  tag_ids?: string[]
}

/** Contesto del visitatore noto allo storefront (per le regole su region e paese). */
export type OfferContext = { now: Date; currency_code?: string; region_id?: string; country_code?: string }

export type ProductOffer =
  | { promotion_id: string; type: "buyget"; buy_qty: number; get_qty: number; percent: number }
  | { promotion_id: string; type: "percentage"; value: number }
  | { promotion_id: string; type: "fixed"; value: number; currency_code: string }

const ruleValues = (rule: OfferRuleLike): string[] =>
  (rule.values ?? []).map((v) => v?.value).filter((v): v is string => typeof v === "string")

/** Valori del prodotto per un attributo di regola Medusa (null = attributo non di prodotto). */
const productValues = (attribute: string, product: OfferProductLike): string[] | null => {
  switch (attribute.replace(/^items\./, "")) {
    case "product.id":
    case "product_id":
      return [product.id]
    case "product.categories.id":
      return product.category_ids ?? []
    case "product.collection_id":
    case "product.collection.id":
      return product.collection_id ? [product.collection_id] : []
    case "product.type_id":
    case "product.type.id":
      return product.type_id ? [product.type_id] : []
    case "product.tags.id":
      return product.tag_ids ?? []
    default:
      return null
  }
}

/** Confronto come Medusa: in/eq = almeno un valore in comune, ne = nessuno. Altri operatori: non noto. */
const compare = (operator: string | null | undefined, actual: string[], expected: string[]): boolean | null => {
  const hit = actual.some((v) => expected.includes(v))
  if (operator === "in" || operator === "eq" || !operator) return hit
  if (operator === "ne") return !hit
  return null
}

/** true solo se tutte le regole valgono di sicuro per questo prodotto e questo visitatore. */
const rulesMatch = (rules: (OfferRuleLike | null)[] | null | undefined, product: OfferProductLike, ctx: OfferContext) =>
  (rules ?? []).every((rule) => {
    if (!rule?.attribute) return true
    const fromProduct = productValues(rule.attribute, product)
    if (fromProduct) return compare(rule.operator, fromProduct, ruleValues(rule)) === true
    const visitor: Record<string, string | undefined> = {
      currency_code: ctx.currency_code,
      "region.id": ctx.region_id,
      region_id: ctx.region_id,
      "shipping_address.country_code": ctx.country_code,
    }
    const value = visitor[rule.attribute]
    // Condizione che lo storefront non conosce (gruppo clienti, canale…): niente etichetta.
    if (value === undefined) return false
    const lower = (list: string[]) => list.map((v) => v.toLowerCase())
    return compare(rule.operator, lower([value]), lower(ruleValues(rule))) === true
  })

const toDate = (value: Date | string | null | undefined) => (value ? new Date(value) : null)

/** Attiva, automatica e dentro le date della campagna. */
export const isLiveAutomaticPromotion = (promotion: OfferPromotionLike, now: Date): boolean => {
  if (!promotion.is_automatic || promotion.status !== "active") return false
  const starts = toDate(promotion.campaign?.starts_at)
  const ends = toDate(promotion.campaign?.ends_at)
  return (!starts || starts <= now) && (!ends || ends > now)
}

/** Etichetta di una promozione per un prodotto, o null se non si applica (o non si sa). */
export const offerForProduct = (
  promotion: OfferPromotionLike,
  product: OfferProductLike,
  ctx: OfferContext
): ProductOffer | null => {
  const method = promotion.application_method
  if (!method || !isLiveAutomaticPromotion(promotion, ctx.now)) return null
  if (!rulesMatch(promotion.rules, product, ctx)) return null

  const value = Number(method.value)
  if (!Number.isFinite(value) || value <= 0) return null
  const currency = method.currency_code?.toLowerCase()
  if (currency && ctx.currency_code && currency !== ctx.currency_code.toLowerCase()) return null

  if (promotion.type === "buyget") {
    // "Prendi X paghi Y": stesso prodotto da comprare e da ricevere scontato.
    const buy = Number(method.buy_rules_min_quantity)
    const get = Number(method.apply_to_quantity)
    if (method.type !== "percentage" || !(buy >= 1) || !(get >= 1)) return null
    if (!(method.buy_rules ?? []).length) return null
    if (!rulesMatch(method.buy_rules, product, ctx) || !rulesMatch(method.target_rules, product, ctx)) return null
    return { promotion_id: promotion.id, type: "buyget", buy_qty: buy, get_qty: get, percent: Math.min(100, value) }
  }

  if (method.target_type === "items") {
    if (!rulesMatch(method.target_rules, product, ctx)) return null
  } else if (method.target_type === "order") {
    // Sconto sull'intero ordine: per prodotto ha senso solo in percentuale.
    if (method.type !== "percentage") return null
  } else {
    return null
  }

  if (method.type === "percentage") {
    return { promotion_id: promotion.id, type: "percentage", value: Math.min(100, value) }
  }
  // Importo fisso: solo "per ogni pezzo" (con "across" si divide sul carrello) e con valuta nota.
  if (method.type === "fixed" && method.allocation === "each" && currency) {
    return { promotion_id: promotion.id, type: "fixed", value, currency_code: currency }
  }
  return null
}

/** Etichette per ogni prodotto, la più conveniente per tipo e senza doppioni. */
export const offersByProduct = (
  promotions: OfferPromotionLike[],
  products: OfferProductLike[],
  ctx: OfferContext
): Record<string, ProductOffer[]> =>
  Object.fromEntries(
    products.map((product) => {
      const offers = promotions
        .map((p) => offerForProduct(p, product, ctx))
        .filter((o): o is ProductOffer => !!o)
      const best = new Map<string, ProductOffer>()
      for (const offer of offers) {
        const key = offer.type === "fixed" ? `fixed:${offer.currency_code}` : offer.type
        const current = best.get(key)
        if (!current || offerStrength(offer) > offerStrength(current)) best.set(key, offer)
      }
      return [product.id, [...best.values()]]
    })
  )

/** Per scegliere tra offerte dello stesso tipo: sconto relativo più alto. */
const offerStrength = (offer: ProductOffer): number =>
  offer.type === "buyget" ? (offer.get_qty * offer.percent) / (offer.buy_qty + offer.get_qty) : offer.value
