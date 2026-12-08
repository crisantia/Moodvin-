import { describe, expect, it } from "vitest"
import { quantityTiers } from "../quantity-tiers"

const prices = [
  { amount: 10, currency_code: "eur", min_quantity: null },
  { amount: 9, currency_code: "eur", min_quantity: 2 },
  { amount: 8, currency_code: "EUR", min_quantity: 5 },
  { amount: 8.5, currency_code: "eur", min_quantity: 5 },
  { amount: 7, currency_code: "usd", min_quantity: 2 },
  { amount: 6, currency_code: "eur", min_quantity: 10, price_list_id: "plist_b2b" },
  { amount: 6, currency_code: "eur", min_quantity: 10, rules_count: 1 },
  { amount: 11, currency_code: "eur", min_quantity: 3 },
]

describe("quantityTiers", () => {
  it("scaglioni del prezzo base nella valuta, più convenienti, ordinati", () => {
    expect(quantityTiers(prices, "eur", 10)).toEqual([
      { min: 2, amount: 9 },
      { min: 5, amount: 8 },
    ])
  })
  it("applica il fattore del prezzo mostrato (es. IVA esclusa)", () => {
    expect(quantityTiers(prices, "eur", 10 / 1.22, 1 / 1.22)).toEqual([
      { min: 2, amount: 7.38 },
      { min: 5, amount: 6.56 },
    ])
  })
  it("niente scaglioni senza prezzi validi", () => {
    expect(quantityTiers(null, "eur", 10)).toEqual([])
    expect(quantityTiers([{ amount: 9, currency_code: "eur", min_quantity: 1 }], "eur", 10)).toEqual([])
  })
})
