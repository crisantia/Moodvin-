/**
 * Storico prezzi per la direttiva Omnibus (art. 6-bis dir. 98/6/CE, modificata
 * dalla dir. 2019/2161; in Italia art. 17-bis Codice del consumo): quando si
 * annuncia una riduzione di prezzo, il riferimento è il prezzo più basso
 * applicato nei 30 giorni precedenti la riduzione.
 * Funzioni pure, testate in __tests__/price-history.unit.spec.ts.
 */

export type PriceRecord = { amount: number; recorded_at: Date | string; price_list_id?: string | null }

export type CurrentPrice = { variant_id: string; currency_code: string; amount: number; price_list_id: string | null }

const time = (d: Date | string) => (d instanceof Date ? d : new Date(d)).getTime()
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Prezzi da registrare: solo quelli nuovi o diversi dall'ultimo registrato,
 * così lo storico contiene una riga per ogni cambio (compatto anche su cataloghi grandi).
 */
export const pricesToRecord = (
  current: CurrentPrice[],
  lastByKey: Map<string, { amount: number; price_list_id: string | null }>
): CurrentPrice[] =>
  current.filter((p) => {
    const last = lastByKey.get(historyKey(p.variant_id, p.currency_code))
    return !last || Number(last.amount) !== Number(p.amount) || (last.price_list_id ?? null) !== (p.price_list_id ?? null)
  })

export const historyKey = (variantId: string, currencyCode: string) => `${variantId}:${currencyCode.toLowerCase()}`

/**
 * Prezzo più basso applicato nei `days` giorni PRIMA che iniziasse il prezzo
 * attuale (l'ultimo registrato). Considera anche il prezzo in vigore all'inizio
 * della finestra (ultimo cambio precedente). null se non c'è storia sufficiente.
 */
export const lowestPriorPrice = (records: PriceRecord[], days = 30): number | null => {
  if (records.length < 2) return null
  const sorted = [...records].sort((a, b) => time(a.recorded_at) - time(b.recorded_at))
  const current = sorted[sorted.length - 1]
  const end = time(current.recorded_at)
  const start = end - days * DAY_MS

  const prior = sorted.slice(0, -1)
  const inWindow = prior.filter((r) => time(r.recorded_at) >= start && time(r.recorded_at) < end)
  const before = prior.filter((r) => time(r.recorded_at) < start)
  const inEffectAtStart = before.length ? before[before.length - 1] : null

  const amounts = [...inWindow, ...(inEffectAtStart ? [inEffectAtStart] : [])].map((r) => Number(r.amount))
  return amounts.length ? Math.min(...amounts) : null
}

/** Ultimo importo registrato (prezzo attuale secondo lo storico), null se non c'è. */
export const latestAmount = (records: PriceRecord[]): number | null => {
  if (!records.length) return null
  const last = records.reduce((a, b) => (time(b.recorded_at) >= time(a.recorded_at) ? b : a))
  return Number(last.amount)
}

/**
 * Per un prodotto: riferimento Omnibus della variante oggi più economica
 * (quella mostrata nelle schede "da X €").
 */
export const productLowestPrior = (
  variantIds: string[],
  historyByVariant: Map<string, PriceRecord[]>,
  days = 30
): number | null => {
  let best: { amount: number; lowest: number | null } | null = null
  for (const id of variantIds) {
    const records = historyByVariant.get(id) ?? []
    const amount = latestAmount(records)
    if (amount == null) continue
    if (!best || amount < best.amount) best = { amount, lowest: lowestPriorPrice(records, days) }
  }
  return best?.lowest ?? null
}
