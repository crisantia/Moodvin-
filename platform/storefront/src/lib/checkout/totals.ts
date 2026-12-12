import type { TaxMode } from "@/lib/products/tax-display"

/**
 * Righe dei totali di carrello, checkout e ordine, coerenti con il negozio:
 * - privati (gross): importi IVA inclusa, che si sommano al totale; l'IVA è
 *   indicata come "di cui IVA" (forma consueta in Italia per i consumatori);
 * - aziende (net): importi IVA esclusa + riga IVA, che si sommano al totale.
 * Prima si mescolavano importi netti e lordi e le righe non tornavano col totale.
 * Funzione pura, testata in __tests__/totals.test.ts.
 */

export type TotalsLike = {
  total?: number | null
  item_total?: number | null
  original_item_total?: number | null
  item_subtotal?: number | null
  shipping_total?: number | null
  shipping_subtotal?: number | null
  discount_total?: number | null
  discount_subtotal?: number | null
  tax_total?: number | null
  gift_card_total?: number | null
}

export type TotalsLine = {
  key: "subtotal" | "subtotalNet" | "discount" | "shipping" | "vat" | "giftCard"
  amount: number
  /** Importo da mostrare con il segno meno (sconti, carte regalo). */
  negative?: boolean
}

export type TotalsBreakdown = {
  lines: TotalsLine[]
  total: number
  /** Solo privati: IVA compresa nel totale ("di cui IVA"). */
  vatIncluded?: number
}

const n = (value: number | null | undefined) => value ?? 0

export const totalsBreakdown = (t: TotalsLike, mode: TaxMode): TotalsBreakdown => {
  const lines: TotalsLine[] = []

  if (mode === "gross") {
    const discount = n(t.discount_total)
    // Subtotale prima degli sconti, IVA inclusa.
    const subtotal = t.original_item_total ?? n(t.item_total) + discount
    lines.push({ key: "subtotal", amount: subtotal })
    if (discount) lines.push({ key: "discount", amount: discount, negative: true })
    lines.push({ key: "shipping", amount: n(t.shipping_total) })
  } else {
    const discount = n(t.discount_subtotal ?? t.discount_total)
    lines.push({ key: "subtotalNet", amount: n(t.item_subtotal) })
    if (discount) lines.push({ key: "discount", amount: discount, negative: true })
    lines.push({ key: "shipping", amount: n(t.shipping_subtotal ?? t.shipping_total) })
    lines.push({ key: "vat", amount: n(t.tax_total) })
  }

  if (n(t.gift_card_total)) lines.push({ key: "giftCard", amount: n(t.gift_card_total), negative: true })

  return {
    lines,
    total: n(t.total),
    ...(mode === "gross" ? { vatIncluded: n(t.tax_total) } : {}),
  }
}

/**
 * Subtotale dei soli articoli per il carrello nell'header e nel cassetto:
 * IVA inclusa per i privati, IVA esclusa per le aziende (come i prezzi prodotto).
 */
export const itemsSubtotal = (t: TotalsLike, mode: TaxMode): number =>
  mode === "gross" ? n(t.item_total) : n(t.item_subtotal)

