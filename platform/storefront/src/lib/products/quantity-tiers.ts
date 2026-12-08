/**
 * Prezzi a scaglioni per quantità ("2+ pezzi: X € cad."), dai prezzi Medusa con
 * min_quantity. Funzione pura, testata in __tests__/quantity-tiers.test.ts.
 */

export type VariantPriceLike = {
  amount?: number | null
  currency_code?: string | null
  min_quantity?: number | null
  max_quantity?: number | null
  price_list_id?: string | null
  rules_count?: number | null
}

export type QuantityTier = { min: number; amount: number }

/**
 * Scaglioni del prezzo base (senza listini né regole) nella valuta indicata, più
 * convenienti del prezzo unitario attuale, ordinati per quantità.
 * `factor` converte gli importi come il prezzo mostrato (es. IVA esclusa per il B2B).
 */
export const quantityTiers = (
  prices: VariantPriceLike[] | null | undefined,
  currencyCode: string,
  unitAmount: number,
  factor = 1
): QuantityTier[] => {
  const byMin = new Map<number, number>()
  for (const p of prices ?? []) {
    const min = Number(p.min_quantity)
    const amount = Number(p.amount)
    if (
      (p.currency_code ?? "").toLowerCase() !== currencyCode.toLowerCase() ||
      p.price_list_id ||
      (p.rules_count ?? 0) > 0 ||
      !(min >= 2) ||
      !Number.isFinite(amount)
    ) {
      continue
    }
    const shown = Math.round(amount * factor * 100) / 100
    if (shown >= unitAmount) continue
    byMin.set(min, Math.min(byMin.get(min) ?? Infinity, shown))
  }
  return [...byMin.entries()].sort((a, b) => a[0] - b[0]).map(([min, amount]) => ({ min, amount }))
}
