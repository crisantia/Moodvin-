import { describe, expect, it } from "vitest"
import { bundleLineDiscount, selectionTotals, type StoreBundle } from "../bundles"

const price = (gross: number, net: number) => ({
  calculated_amount: gross,
  calculated_amount_with_tax: gross,
  calculated_amount_without_tax: net,
  is_calculated_price_tax_inclusive: true,
  currency_code: "eur",
})

const bundle: StoreBundle = {
  id: "b",
  title: "Set",
  discount_type: "percentage",
  discount_value: 10,
  currency_code: "eur",
  items: [
    { id: "m", is_main: true, quantity: 1, product: { id: "p1", title: "A", handle: "a", thumbnail: null }, variant: { id: "v1", title: null, price: price(12.2, 10) } },
    { id: "c1", is_main: false, quantity: 2, product: { id: "p2", title: "B", handle: "b", thumbnail: null }, variant: { id: "v2", title: null, price: price(6.1, 5) } },
    { id: "c2", is_main: false, quantity: 1, product: { id: "p3", title: "C", handle: "c", thumbnail: null }, variant: { id: "v3", title: null, price: price(0.1, 0.08) } },
  ],
  pricing: {
    gross: { subtotal: 24.5, requested_discount: 2.45, discount: 2.45, total: 22.05, capped: false, lines: [] },
    net: { subtotal: 20.08, requested_discount: 2.01, discount: 2.01, total: 18.07, capped: false, lines: [] },
    capped: false,
  },
}

describe("selectionTotals", () => {
  it("tutti selezionati: prezzo del bundle dal backend", () => {
    expect(selectionTotals(bundle, new Set(["c1", "c2"]), "gross")).toEqual({ subtotal: 24.5, total: 22.05, savings: 2.45, complete: true, count: 3 })
    expect(selectionTotals(bundle, new Set(["c1", "c2"]), "net").total).toBe(18.07)
  })
  it("selezione parziale: somma semplice al centesimo, nessun risparmio", () => {
    const t = selectionTotals(bundle, new Set(["c2"]), "gross")
    expect(t).toEqual({ subtotal: 12.3, total: 12.3, savings: 0, complete: false, count: 2 })
  })
  it("il principale c'è sempre", () => expect(selectionTotals(bundle, new Set(), "net").total).toBe(10))
})

describe("bundleLineDiscount", () => {
  it("quota delle rettifiche senza codice sullo sconto della riga", () => {
    const line = {
      metadata: { bundle_group_id: "g" },
      adjustments: [{ code: null, amount: 3 }, { code: "WELCOME", amount: 1 }],
      discount_total: 4,
      discount_subtotal: 3.28,
    }
    expect(bundleLineDiscount(line, "gross")).toBe(3)
    expect(bundleLineDiscount(line, "net")).toBe(2.46)
  })
  it("riga senza bundle o senza sconto bundle → 0", () => {
    expect(bundleLineDiscount({ adjustments: [{ code: null, amount: 3 }], discount_total: 3 }, "gross")).toBe(0)
    expect(bundleLineDiscount({ metadata: { bundle_group_id: "g" }, adjustments: [], discount_total: 0 }, "gross")).toBe(0)
  })
})
