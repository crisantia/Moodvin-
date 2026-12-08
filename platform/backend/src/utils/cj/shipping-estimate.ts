/**
 * Stima della spedizione CJ per variante (funzioni pure, testate in
 * __tests__/cj-shipping-estimate.unit.spec.ts).
 *
 * Ogni stima costa 10 punti di quota CJ: invece di chiederla per tutte le
 * varianti si chiede per pochi pesi rappresentativi (il più pesante, il più
 * leggero e alcuni intermedi) e alle altre si assegna quella del peso uguale o
 * immediatamente superiore (stima prudente: mai sottostimare la spedizione).
 */

export type ShippingEstimate = { usd: number; logistic: string }
export type VariantWeight = { vid: string; weight_g: number | null | undefined }

/** Giorni dopo i quali una stima va rifatta (le tariffe cambiano). */
export const SHIPPING_STALE_DAYS = 7

const weightOf = (v: VariantWeight) => Math.max(0, Math.round(Number(v.weight_g) || 0))

/** Varianti da interrogare: una per peso, al massimo `max`, distribuite tra il più leggero e il più pesante. */
export const freightSamples = (variants: VariantWeight[], max = 5): string[] => {
  const byWeight = new Map<number, string>()
  for (const v of variants) if (!byWeight.has(weightOf(v))) byWeight.set(weightOf(v), v.vid)
  const weights = [...byWeight.keys()].sort((a, b) => a - b)
  if (weights.length <= max) return weights.map((w) => byWeight.get(w)!)
  const picked = new Set<number>()
  for (let i = 0; i < max; i++) picked.add(weights[Math.round((i * (weights.length - 1)) / (max - 1))])
  return [...picked].sort((a, b) => a - b).map((w) => byWeight.get(w)!)
}

/** Stima per ogni variante: la sua, altrimenti quella del peso uguale o superiore più vicino. */
export const assignShipping = (
  variants: VariantWeight[],
  estimates: Record<string, ShippingEstimate>
): Record<string, ShippingEstimate> => {
  const known = variants
    .filter((v) => estimates[v.vid])
    .map((v) => ({ weight: weightOf(v), estimate: estimates[v.vid] }))
    .sort((a, b) => a.weight - b.weight)
  if (!known.length) return {}
  const out: Record<string, ShippingEstimate> = {}
  for (const v of variants) {
    out[v.vid] = estimates[v.vid] ?? (known.find((k) => k.weight >= weightOf(v)) ?? known[known.length - 1]).estimate
  }
  return out
}

/** true se la stima manca o è più vecchia di SHIPPING_STALE_DAYS. */
export const isShippingStale = (checkedAt: Date | string | null | undefined, now: Date, days = SHIPPING_STALE_DAYS): boolean =>
  !checkedAt || now.getTime() - new Date(checkedAt).getTime() > days * 24 * 60 * 60 * 1000
