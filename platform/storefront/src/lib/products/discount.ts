/**
 * Sconto da mostrare (stile Amazon) nel rispetto della direttiva Omnibus.
 * Funzione pura, testata in __tests__/discount.test.ts.
 *
 * Per i consumatori (B2C) il riferimento di uno sconto è il prezzo più basso dei
 * 30 giorni precedenti la riduzione (storico prezzi del backend): la percentuale
 * e il "Risparmi" si calcolano su quello. Se lo storico manca si usa il prezzo di
 * listino. Se il riferimento non è più alto del prezzo attuale, NON si annuncia
 * nessuno sconto (niente barrato, niente badge).
 */

export type DiscountInput = {
  current: number
  /** Prezzo di listino (original_amount di Medusa), null se non c'è. */
  original: number | null
  /** Prezzo più basso dei 30 giorni precedenti (storico), null se manca. */
  lowestPrior?: number | null
  /** true per i consumatori (B2C, prezzi IVA inclusa): si applica Omnibus. */
  omnibus: boolean
}

export type DiscountInfo = {
  reference: number
  percent: number
  savings: number
  /** Da dove viene il riferimento: storico 30 giorni o prezzo di listino. */
  source: "lowest30" | "list"
}

const cents = (n: number) => Math.round(n * 100) / 100

export const discountInfo = ({ current, original, lowestPrior, omnibus }: DiscountInput): DiscountInfo | null => {
  if (!Number.isFinite(current) || current < 0) return null
  const useHistory = omnibus && lowestPrior != null && Number.isFinite(lowestPrior)
  const reference = useHistory ? (lowestPrior as number) : original
  if (reference == null || !Number.isFinite(reference) || reference - current < 0.005) return null
  const percent = Math.round(((reference - current) / reference) * 100)
  if (percent < 1) return null
  return { reference, percent, savings: cents(reference - current), source: useHistory ? "lowest30" : "list" }
}

/**
 * Lo storico registra l'importo calcolato di Medusa (come salvato nel listino);
 * per confrontarlo con il prezzo mostrato (IVA inclusa o esclusa) si applica
 * lo stesso rapporto. null se non convertibile.
 */
export const toShownUnits = (
  stored: number | null | undefined,
  calculatedAmount: number | null | undefined,
  shownAmount: number
): number | null => {
  if (stored == null || !Number.isFinite(stored) || !calculatedAmount || calculatedAmount <= 0) return null
  return Math.round(((stored * shownAmount) / calculatedAmount) * 100) / 100
}
