/**
 * Conti dei bundle "Spesso comprati insieme" (docs/adr/0004-bundle.md).
 * Funzioni pure, senza dipendenze: le usano carrello (hook), API store e Admin.
 * Tutto si calcola in centesimi interi: la somma degli sconti per riga è sempre
 * esattamente lo sconto totale (metodo dei resti maggiori).
 */

export type BundleDiscountType = "percentage" | "fixed"

export type BundleDiscount = {
  type: BundleDiscountType
  /** Percentuale (0–100) oppure importo fisso per set, nella stessa base dei prezzi. */
  value: number
}

export type BundlePricingLine = {
  key: string
  /** Prezzo unitario (lordo o netto: conta solo che tutte le righe abbiano la stessa base). */
  unit_amount: number
  /** Pezzi di questa riga nel calcolo (quantità dell'articolo × numero di set). */
  quantity: number
  /** Sconto massimo ammesso su questa riga (pavimento, altri sconti). null = fino a zero. */
  max_discount?: number | null
}

export type BundlePricedLine = {
  key: string
  subtotal: number
  discount: number
  total: number
  /** true se il tetto della riga ha limitato la sua quota. */
  capped: boolean
}

export type BundlePricing = {
  subtotal: number
  /** Sconto richiesto dalla regola del bundle, prima dei tetti. */
  requested_discount: number
  discount: number
  total: number
  /** true se i tetti (pavimento CJ) hanno ridotto lo sconto rispetto alla regola. */
  capped: boolean
  lines: BundlePricedLine[]
}

export const toCents = (value: number): number => Math.round(Math.round(value * 1e6) / 1e4)
export const fromCents = (cents: number): number => cents / 100

const nonNegative = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)

/**
 * Ripartisce `total` centesimi tra le righe in proporzione a `weights`, senza
 * superare `caps`. Prima la ripartizione ideale (con ridistribuzione di quello
 * che non entra nelle righe al tetto), poi l'arrotondamento: parte intera a
 * ciascuno e i centesimi restanti ai resti più grandi. Restituisce centesimi
 * interi la cui somma è min(total, Σ caps).
 */
export const allocateCents = (total: number, weights: number[], caps: number[]): number[] => {
  const n = weights.length
  const cap = caps.map((c) => Math.max(0, Math.floor(c)))
  const target = Math.min(Math.max(0, Math.floor(total)), cap.reduce((s, c) => s + c, 0))
  const ideal = new Array<number>(n).fill(0)
  if (target === 0) return ideal

  // Ripartizione ideale con tetti (water filling).
  let open = weights.map((w, i) => i).filter((i) => cap[i] > 0)
  let remaining = target
  while (open.length && remaining > 1e-9) {
    const base = open.reduce((s, i) => s + Math.max(weights[i], 0), 0)
    const share = (i: number) => (base > 0 ? (remaining * Math.max(weights[i], 0)) / base : remaining / open.length)
    const over = open.filter((i) => share(i) >= cap[i])
    if (!over.length) {
      for (const i of open) ideal[i] = share(i)
      remaining = 0
      break
    }
    for (const i of over) {
      ideal[i] = cap[i]
      remaining -= cap[i]
    }
    open = open.filter((i) => !over.includes(i))
  }

  // Arrotondamento con i resti maggiori (a parità: peso maggiore, poi ordine).
  const out = ideal.map((v, i) => Math.min(Math.floor(v + 1e-9), cap[i]))
  let left = target - out.reduce((s, v) => s + v, 0)
  const order = ideal
    .map((v, i) => ({ i, frac: v - Math.floor(v + 1e-9) }))
    .sort((a, b) => b.frac - a.frac || weights[b.i] - weights[a.i] || a.i - b.i)
  while (left > 0) {
    let moved = false
    for (const { i } of order) {
      if (left === 0) break
      if (out[i] < cap[i]) {
        out[i] += 1
        left -= 1
        moved = true
      }
    }
    if (!moved) break
  }
  return out
}

/** Sconto richiesto dalla regola, in centesimi, su un subtotale in centesimi e `sets` set. */
export const requestedDiscountCents = (discount: BundleDiscount, subtotalCents: number, sets = 1): number => {
  const value = nonNegative(discount.value)
  if (discount.type === "percentage") {
    return Math.min(subtotalCents, Math.round((subtotalCents * Math.min(value, 100)) / 100))
  }
  return Math.min(subtotalCents, toCents(value) * Math.max(0, Math.floor(sets)))
}

/**
 * Totale, risparmio e sconto per riga di un bundle.
 * `sets` serve solo per lo sconto fisso (importo × numero di set); le quantità
 * delle righe devono già comprendere i set.
 */
export const computeBundlePricing = (
  lines: BundlePricingLine[],
  discount: BundleDiscount,
  sets = 1
): BundlePricing => {
  const subtotals = lines.map((l) => toCents(nonNegative(l.unit_amount)) * Math.max(0, Math.floor(l.quantity)))
  const caps = lines.map((l, i) =>
    l.max_discount === null || l.max_discount === undefined
      ? subtotals[i]
      : Math.min(subtotals[i], Math.max(0, Math.floor(toCents(l.max_discount))))
  )
  const subtotal = subtotals.reduce((s, v) => s + v, 0)
  const requested = requestedDiscountCents(discount, subtotal, sets)
  const alloc = allocateCents(requested, subtotals, caps)
  const totalDiscount = alloc.reduce((s, v) => s + v, 0)

  // Quota ideale senza tetti: serve per dire quali righe sono state limitate.
  const uncapped = allocateCents(requested, subtotals, subtotals)

  return {
    subtotal: fromCents(subtotal),
    requested_discount: fromCents(requested),
    discount: fromCents(totalDiscount),
    total: fromCents(subtotal - totalDiscount),
    capped: totalDiscount < requested,
    lines: lines.map((l, i) => ({
      key: l.key,
      subtotal: fromCents(subtotals[i]),
      discount: fromCents(alloc[i]),
      total: fromCents(subtotals[i] - alloc[i]),
      capped: alloc[i] < uncapped[i] && alloc[i] === caps[i],
    })),
  }
}

/**
 * Stesso bundle in un'altra base (lordo ↔ netto) per lo storefront: ogni riga
 * prende il suo subtotale nella nuova base e lo sconto convertito con lo stesso
 * rapporto (aliquota della riga). I totali sono le somme delle righe.
 */
export const projectBundlePricing = (pricing: BundlePricing, subtotalByKey: Record<string, number>): BundlePricing => {
  const lines = pricing.lines.map((l) => {
    const target = toCents(nonNegative(subtotalByKey[l.key] ?? l.subtotal))
    const base = toCents(l.subtotal)
    const disc = base > 0 ? Math.min(target, Math.round((toCents(l.discount) * target) / base)) : 0
    return { key: l.key, subtotal: target, discount: disc, capped: l.capped }
  })
  const subtotal = lines.reduce((s, l) => s + l.subtotal, 0)
  const discount = lines.reduce((s, l) => s + l.discount, 0)
  const ratio = pricing.discount > 0 ? discount / toCents(pricing.discount) : 1
  return {
    subtotal: fromCents(subtotal),
    requested_discount: fromCents(Math.round(toCents(pricing.requested_discount) * ratio)),
    discount: fromCents(discount),
    total: fromCents(subtotal - discount),
    capped: pricing.capped,
    lines: lines.map((l) => ({
      key: l.key,
      subtotal: fromCents(l.subtotal),
      discount: fromCents(l.discount),
      total: fromCents(l.subtotal - l.discount),
      capped: l.capped,
    })),
  }
}
