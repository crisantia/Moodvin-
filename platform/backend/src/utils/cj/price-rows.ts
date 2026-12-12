/**
 * Prezzi delle varianti per la pagina "Prezzi e margini" (funzioni pure,
 * testate in __tests__/cj-price-rows.unit.spec.ts).
 */

export type PriceLike = {
  id?: string | null
  amount?: number | string | null
  currency_code?: string | null
  min_quantity?: number | string | null
  max_quantity?: number | string | null
  rules_count?: number | null
  price_rules?: ({ attribute?: string | null; value?: string | null } | null)[] | null
  /** Prezzi dei listini (B2B, saldi): non sono il prezzo base e non si toccano qui. */
  price_list_id?: string | null
}

/** Prezzo base in euro: senza scaglioni di quantità e senza regole (es. per region). */
const isBaseEur = (p: PriceLike) =>
  !p.price_list_id &&
  (p.currency_code ?? "").toLowerCase() === "eur" &&
  (p.min_quantity == null || Number(p.min_quantity) <= 1) &&
  p.max_quantity == null &&
  !(p.rules_count ?? 0) &&
  !(p.price_rules ?? []).filter(Boolean).length

export const basePriceEur = (prices: (PriceLike | null)[] | null | undefined): number | null => {
  const base = (prices ?? []).find((p): p is PriceLike => !!p && isBaseEur(p))
  const amount = Number(base?.amount)
  return base && Number.isFinite(amount) ? amount : null
}

export type PriceInput = {
  id?: string
  amount: number
  currency_code: string
  min_quantity?: number
  max_quantity?: number
  rules?: Record<string, string>
}

/**
 * Lista completa dei prezzi da salvare per una variante: si cambia solo il
 * prezzo base in euro e si conservano tutti gli altri (scaglioni, valute,
 * region) con i loro id, perché l'aggiornamento li sostituisce in blocco.
 */
export const replaceBaseEurPrice = (prices: (PriceLike | null)[] | null | undefined, amount: number): PriceInput[] => {
  let replaced = false
  const out: PriceInput[] = []
  for (const p of prices ?? []) {
    if (!p?.id || !p.currency_code || p.price_list_id) continue
    const rules = Object.fromEntries(
      (p.price_rules ?? [])
        .filter((r): r is { attribute: string; value: string } => !!r?.attribute && r.value != null)
        .map((r) => [r.attribute, r.value])
    )
    const base = !replaced && isBaseEur(p)
    if (base) replaced = true
    out.push({
      id: p.id,
      amount: base ? amount : Number(p.amount),
      currency_code: p.currency_code,
      ...(p.min_quantity != null ? { min_quantity: Number(p.min_quantity) } : {}),
      ...(p.max_quantity != null ? { max_quantity: Number(p.max_quantity) } : {}),
      ...(Object.keys(rules).length ? { rules } : {}),
    })
  }
  if (!replaced) out.push({ amount, currency_code: "eur" })
  return out
}

/** Prezzo in euro di un listino per la variante (es. il listino B2B). */
export const priceListPriceEur = (prices: (PriceLike | null)[] | null | undefined, priceListId: string | null): number | null => {
  if (!priceListId) return null
  const p = (prices ?? []).find((x) => !!x && x.price_list_id === priceListId && (x.currency_code ?? "").toLowerCase() === "eur")
  const amount = Number(p?.amount)
  return p && Number.isFinite(amount) ? amount : null
}
