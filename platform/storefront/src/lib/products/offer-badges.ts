/**
 * Etichette offerta di un prodotto ("3x2", "-20% nel carrello", "Da 3 pz: -20%").
 * Funzione pura, testata in __tests__/offer-badges.test.ts.
 *
 * Le offerte arrivano da GET /store/offers (solo promozioni automatiche, mai
 * codici); gli scaglioni per quantità da lib/products/quantity-tiers.ts.
 */
import type { QuantityTier } from "./quantity-tiers"

/** Modello compatto restituito dal backend (utils/product-offers.ts). */
export type ProductOffer =
  | { promotion_id: string; type: "buyget"; buy_qty: number; get_qty: number; percent: number }
  | { promotion_id: string; type: "percentage"; value: number }
  | { promotion_id: string; type: "fixed"; value: number; currency_code: string }

export type OfferBadge =
  | { kind: "buyget"; buy: number; get: number; total: number; percent: number }
  | { kind: "percent"; percent: number }
  | { kind: "fixed"; amount: number; currencyCode: string }
  | { kind: "tier"; min: number; percent: number }

const KIND_ORDER: OfferBadge["kind"][] = ["buyget", "percent", "fixed", "tier"]

/**
 * Etichette da mostrare, nell'ordine: "3x2", percentuale, importo fisso, scaglione.
 * Lo scaglione è il primo (quantità minima più bassa) con almeno l'1% di sconto
 * sul prezzo unitario mostrato. `max` limita quante etichette (le schede ne hanno poco spazio).
 */
export const offerBadges = ({
  offers,
  tiers = [],
  unitAmount,
  max = 2,
}: {
  offers?: ProductOffer[] | null
  tiers?: QuantityTier[]
  unitAmount?: number | null
  max?: number
}): OfferBadge[] => {
  const badges: OfferBadge[] = []
  for (const offer of offers ?? []) {
    if (offer.type === "buyget" && offer.buy_qty >= 1 && offer.get_qty >= 1 && offer.percent > 0) {
      badges.push({
        kind: "buyget",
        buy: offer.buy_qty,
        get: offer.get_qty,
        total: offer.buy_qty + offer.get_qty,
        percent: Math.round(offer.percent),
      })
    } else if (offer.type === "percentage" && offer.value > 0) {
      badges.push({ kind: "percent", percent: Math.round(offer.value) })
    } else if (offer.type === "fixed" && offer.value > 0) {
      badges.push({ kind: "fixed", amount: offer.value, currencyCode: offer.currency_code })
    }
  }

  if (unitAmount && unitAmount > 0) {
    const tier = tiers
      // Per difetto: lo sconto annunciato non supera mai quello reale (epsilon per gli arrotondamenti binari).
      .map((t) => ({ min: t.min, percent: Math.floor((1 - t.amount / unitAmount) * 100 + 1e-9) }))
      .find((t) => t.percent >= 1)
    if (tier) badges.push({ kind: "tier", ...tier })
  }

  // Una sola etichetta per tipo (la prima), poi in ordine di importanza.
  const unique = KIND_ORDER.map((kind) => badges.find((b) => b.kind === kind)).filter(
    (b): b is OfferBadge => !!b
  )
  return unique.slice(0, Math.max(0, max))
}
