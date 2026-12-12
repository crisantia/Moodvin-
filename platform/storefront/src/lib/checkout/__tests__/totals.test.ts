import { describe, expect, it } from "vitest"
import { itemsSubtotal, totalsBreakdown } from "../totals"

// Carrello reale dell'ordine di prova: smartphone 959 € IVA inclusa + spedizione 10 €, IVA 22%.
const cart = {
  total: 969,
  item_total: 959,
  original_item_total: 959,
  item_subtotal: 786.07,
  shipping_total: 10,
  shipping_subtotal: 8.2,
  discount_total: 0,
  discount_subtotal: 0,
  tax_total: 174.74,
  gift_card_total: 0,
}

const sum = (b: ReturnType<typeof totalsBreakdown>) =>
  Math.round(b.lines.reduce((acc, l) => acc + (l.negative ? -l.amount : l.amount), 0) * 100) / 100

describe("totalsBreakdown", () => {
  it("privati: importi IVA inclusa che tornano col totale, IVA come 'di cui'", () => {
    const b = totalsBreakdown(cart, "gross")
    expect(b.lines.map((l) => [l.key, l.amount])).toEqual([
      ["subtotal", 959],
      ["shipping", 10],
    ])
    expect(sum(b)).toBe(b.total)
    expect(b.vatIncluded).toBe(174.74)
  })

  it("aziende: importi IVA esclusa più riga IVA", () => {
    const b = totalsBreakdown(cart, "net")
    expect(b.lines.map((l) => l.key)).toEqual(["subtotalNet", "shipping", "vat"])
    expect(Math.abs(sum(b) - b.total)).toBeLessThan(0.02)
    expect(b.vatIncluded).toBeUndefined()
  })

  it("sconti e carte regalo in negativo", () => {
    const b = totalsBreakdown(
      { ...cart, item_total: 859, discount_total: 100, gift_card_total: 50, total: 819 },
      "gross"
    )
    expect(b.lines.find((l) => l.key === "discount")).toEqual({ key: "discount", amount: 100, negative: true })
    expect(b.lines.find((l) => l.key === "giftCard")).toEqual({ key: "giftCard", amount: 50, negative: true })
  })
})

describe("itemsSubtotal", () => {
  it("privati IVA inclusa, aziende IVA esclusa", () => {
    expect(itemsSubtotal(cart, "gross")).toBe(959)
    expect(itemsSubtotal(cart, "net")).toBe(786.07)
  })
})

