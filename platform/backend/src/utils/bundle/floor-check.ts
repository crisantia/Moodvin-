/**
 * Avviso pavimento per l'Admin (funzione pura, testata in __tests__/bundle-floor-check.unit.spec.ts):
 * con lo sconto richiesto, quali articoli CJ scenderebbero sotto il pavimento
 * (costo atterrato + margine minimo) e quanto sconto il carrello concederà davvero.
 */
import { computeBundlePricing, fromCents, toCents, type BundleDiscount, type BundlePricing } from "./pricing"

export type FloorCheckLine = {
  key: string
  /** Prezzo lordo per pezzo (EUR, IVA inclusa). */
  unit_amount: number
  quantity: number
  /** Pavimento lordo per pezzo; undefined = non CJ (nessun pavimento), null = nessuno sconto ammesso. */
  floor_unit?: number | null
}

export type FloorCheckLineResult = {
  key: string
  floor_unit: number | null
  /** Prezzo per pezzo dopo lo sconto richiesto (senza tetti). */
  discounted_unit: number
  breach: boolean
  /** Sconto massimo che la riga regge. */
  max_discount: number
}

export type FloorCheckResult = {
  /** Conti con lo sconto richiesto, senza tetti. */
  requested: BundlePricing
  /** Conti come li farà il carrello (con i tetti). */
  effective: BundlePricing
  lines: FloorCheckLineResult[]
  breach: boolean
}

export const checkBundleFloors = (lines: FloorCheckLine[], discount: BundleDiscount): FloorCheckResult => {
  const maxDiscount = (l: FloorCheckLine): number | null => {
    if (l.floor_unit === undefined) return null
    if (l.floor_unit === null) return 0
    return fromCents(Math.max(0, (toCents(l.unit_amount) - toCents(l.floor_unit)) * Math.max(0, Math.floor(l.quantity))))
  }
  const requested = computeBundlePricing(
    lines.map((l) => ({ key: l.key, unit_amount: l.unit_amount, quantity: l.quantity })),
    discount
  )
  const effective = computeBundlePricing(
    lines.map((l) => ({ key: l.key, unit_amount: l.unit_amount, quantity: l.quantity, max_discount: maxDiscount(l) })),
    discount
  )
  const results = lines.map((l, i) => {
    const r = requested.lines[i]
    const qty = Math.max(1, Math.floor(l.quantity))
    const discountedUnit = fromCents(Math.floor(toCents(r.total) / qty))
    const floor = l.floor_unit === undefined ? null : l.floor_unit
    const max = maxDiscount(l)
    return {
      key: l.key,
      floor_unit: floor,
      discounted_unit: discountedUnit,
      breach: l.floor_unit === null ? r.discount > 0 : floor !== null && toCents(r.total) < toCents(floor) * qty,
      max_discount: max ?? r.subtotal,
    }
  })
  return { requested, effective, lines: results, breach: results.some((r) => r.breach) }
}
