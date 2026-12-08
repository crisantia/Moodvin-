import type { TaxMode } from "@/lib/products/tax-display"

/**
 * Bundle "Spesso comprati insieme" nello storefront (docs/adr/0004-bundle.md).
 * I conti veri li fa il backend (GET /store/bundles, stesse funzioni del
 * carrello): qui solo scelta del lordo/netto, somma degli articoli selezionati
 * e lettura dello sconto bundle sulle righe del carrello. Funzioni pure,
 * testate in __tests__/bundles.test.ts.
 */

export type BundlePrice = {
  calculated_amount: number
  calculated_amount_with_tax: number
  calculated_amount_without_tax: number
  is_calculated_price_tax_inclusive: boolean
  currency_code: string
}

export type BundlePricingLine = { key: string; subtotal: number; discount: number; total: number; capped: boolean }

export type BundlePricing = {
  subtotal: number
  requested_discount: number
  discount: number
  total: number
  capped: boolean
  lines: BundlePricingLine[]
}

export type StoreBundleItem = {
  id: string
  is_main: boolean
  quantity: number
  product: { id: string; title: string; handle: string; thumbnail: string | null }
  variant: { id: string; title: string | null; price: BundlePrice }
}

export type StoreBundle = {
  id: string
  title: string
  discount_type: "percentage" | "fixed"
  discount_value: number
  currency_code: string
  items: StoreBundleItem[]
  pricing: { gross: BundlePricing; net: BundlePricing; capped: boolean }
}

const cents = (v: number) => Math.round(v * 100)

/** Prezzo unitario da mostrare: IVA inclusa per i privati, esclusa per le aziende. */
export const unitPrice = (item: StoreBundleItem, mode: TaxMode): number =>
  mode === "gross" ? item.variant.price.calculated_amount_with_tax : item.variant.price.calculated_amount_without_tax

export type BundleSelectionTotals = {
  /** Somma degli articoli selezionati, prezzo pieno. */
  subtotal: number
  /** Totale da pagare: con lo sconto solo se tutti gli articoli sono selezionati. */
  total: number
  savings: number
  /** Tutti selezionati: si aggiunge il bundle con lo sconto. */
  complete: boolean
  count: number
}

/**
 * Totali del riquadro. Lo sconto vale solo con tutti gli articoli: con una
 * selezione parziale il totale è la semplice somma (al centesimo).
 */
export const selectionTotals = (bundle: StoreBundle, selected: ReadonlySet<string>, mode: TaxMode): BundleSelectionTotals => {
  const chosen = bundle.items.filter((i) => i.is_main || selected.has(i.id))
  const complete = chosen.length === bundle.items.length
  if (complete) {
    const p = bundle.pricing[mode]
    return { subtotal: p.subtotal, total: p.total, savings: p.discount, complete, count: chosen.length }
  }
  const sum = chosen.reduce((s, i) => s + cents(unitPrice(i, mode)) * i.quantity, 0) / 100
  return { subtotal: sum, total: sum, savings: 0, complete, count: chosen.length }
}

export type CartLineLike = {
  metadata?: Record<string, unknown> | null
  adjustments?: ({ code?: string | null; amount?: number | null } | null)[] | null
  discount_total?: number | null
  discount_subtotal?: number | null
}

/**
 * Sconto bundle di una riga del carrello nella base mostrata (lordo/netto):
 * quota delle rettifiche senza codice (quelle del bundle) sullo sconto della
 * riga calcolato da Medusa. 0 se la riga non fa parte di un bundle.
 */
export const bundleLineDiscount = (line: CartLineLike, mode: TaxMode): number => {
  if (!line.metadata?.bundle_group_id) return 0
  const adj = (line.adjustments ?? []).filter((a): a is { code?: string | null; amount?: number | null } => !!a)
  const all = adj.reduce((s, a) => s + (Number(a.amount) || 0), 0)
  const bundle = adj.filter((a) => !a.code).reduce((s, a) => s + (Number(a.amount) || 0), 0)
  if (!(bundle > 0) || !(all > 0)) return 0
  const lineDiscount = mode === "gross" ? line.discount_total : line.discount_subtotal ?? line.discount_total
  return Math.round(((Number(lineDiscount) || 0) * bundle) / all * 100) / 100
}
