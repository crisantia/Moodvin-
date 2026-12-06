/**
 * Quale prezzo mostrare, con o senza IVA, in base al negozio.
 * - Privati (B2C): prezzo IVA inclusa (obbligatorio verso i consumatori).
 * - Aziende (B2B): prezzo IVA esclusa, come d'uso tra imprese.
 * Medusa calcola entrambi gli importi quando la richiesta ha region e paese.
 * Funzioni pure, testate in __tests__/tax-display.test.ts.
 */

export type TaxMode = "gross" | "net"

export type CalculatedPriceLike = {
  calculated_amount?: number | null
  original_amount?: number | null
  calculated_amount_with_tax?: number | null
  calculated_amount_without_tax?: number | null
  original_amount_with_tax?: number | null
  original_amount_without_tax?: number | null
  is_calculated_price_tax_inclusive?: boolean | null
  currency_code?: string | null
}

export type DisplayPrice = {
  amount: number
  original: number | null
  /** true se l'importo mostrato comprende l'IVA. */
  taxIncluded: boolean
  currencyCode: string
}

export const taxModeForStore = (storeId: string): TaxMode => (storeId === "b2b" ? "net" : "gross")

/**
 * Importo da mostrare. Se Medusa non ha calcolato l'importo richiesto (manca il
 * paese o l'aliquota) usa il prezzo di listino e dice onestamente se comprende l'IVA.
 */
export const displayPrice = (price: CalculatedPriceLike | null | undefined, mode: TaxMode): DisplayPrice | null => {
  if (!price || price.calculated_amount == null) return null

  const wanted = mode === "gross" ? price.calculated_amount_with_tax : price.calculated_amount_without_tax
  const wantedOriginal = mode === "gross" ? price.original_amount_with_tax : price.original_amount_without_tax
  const computed = wanted != null

  const amount = computed ? (wanted as number) : price.calculated_amount
  const original = computed ? (wantedOriginal ?? null) : (price.original_amount ?? null)

  return {
    amount,
    original: original != null && original > amount ? original : null,
    taxIncluded: computed ? mode === "gross" : !!price.is_calculated_price_tax_inclusive,
    currencyCode: price.currency_code ?? "",
  }
}
