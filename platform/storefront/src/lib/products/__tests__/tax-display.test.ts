import { describe, expect, it } from "vitest"
import { displayPrice, taxModeForStore } from "../tax-display"

const price = {
  calculated_amount: 999,
  original_amount: 999,
  calculated_amount_with_tax: 999,
  calculated_amount_without_tax: 818.85,
  original_amount_with_tax: 1099,
  original_amount_without_tax: 900.82,
  is_calculated_price_tax_inclusive: true,
  currency_code: "eur",
}

describe("taxModeForStore", () => {
  it("B2B senza IVA, tutti gli altri con IVA", () => {
    expect(taxModeForStore("b2b")).toBe("net")
    expect(taxModeForStore("b2c")).toBe("gross")
  })
})

describe("displayPrice", () => {
  it("privati: prezzo IVA inclusa, con il prezzo pieno se scontato", () => {
    expect(displayPrice(price, "gross")).toEqual({ amount: 999, original: 1099, taxIncluded: true, currencyCode: "eur" })
  })
  it("aziende: prezzo IVA esclusa", () => {
    expect(displayPrice(price, "net")).toEqual({ amount: 818.85, original: 900.82, taxIncluded: false, currencyCode: "eur" })
  })
  it("senza importi calcolati usa il listino e ne dichiara l'IVA", () => {
    const listino = { calculated_amount: 50, original_amount: 50, is_calculated_price_tax_inclusive: false, currency_code: "eur" }
    expect(displayPrice(listino, "net")).toEqual({ amount: 50, original: null, taxIncluded: false, currencyCode: "eur" })
    expect(displayPrice(listino, "gross")?.taxIncluded).toBe(false)
  })
  it("niente prezzo, niente risultato", () => {
    expect(displayPrice(null, "gross")).toBeNull()
    expect(displayPrice({ calculated_amount: null }, "gross")).toBeNull()
  })
})
