/**
 * Calcoli di prezzo e margine per l'Admin: le stesse funzioni pure del backend
 * (utils/cj/pricing.ts, senza dipendenze), così il margine mostrato mentre si
 * scrive un prezzo coincide con quello calcolato dal server.
 */
export {
  applyCategoryOverride,
  b2bPriceFromB2c,
  DEFAULT_PRICING_SETTINGS,
  landedCostEur,
  marginBreakdown,
  normalizePricingSettings,
  retailPriceFromRule,
  tierMultiplier,
  type CategoryRuleOverride,
  type MarginBreakdown,
  type PricingSettings,
  type PricingTier,
} from "../../utils/cj/pricing"

const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" })
const usd = new Intl.NumberFormat("it-IT", { style: "currency", currency: "USD" })

export const formatEur = (v: number | null | undefined) => (v === null || v === undefined ? "—" : eur.format(v))
/** 74.7 → "74,7%" (formato italiano). */
export const formatPercent = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `${v.toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`
export const formatUsd = (v: number | null | undefined) => (v === null || v === undefined ? "—" : usd.format(v))

/** "12,5" o "12.5" → 12.5; vuoto o non valido → null. */
export const parseAmount = (text: string): number | null => {
  const n = Number(text.trim().replace(/\s/g, "").replace(",", "."))
  return text.trim() !== "" && Number.isFinite(n) ? n : null
}

/** "Animali › Cani › Ciotole" dall'albero delle categorie. */
export const categoryPath = (id: string, categories: { id: string; name: string; parent_category_id: string | null }[]): string => {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const names: string[] = []
  const seen = new Set<string>()
  for (let cur = byId.get(id); cur && !seen.has(cur.id); cur = cur.parent_category_id ? byId.get(cur.parent_category_id) : undefined) {
    seen.add(cur.id)
    names.unshift(cur.name)
  }
  return names.join(" › ") || id
}
