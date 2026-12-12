import { describe, expect, it } from "vitest"
import { offerBadges } from "../offer-badges"

describe("offerBadges", () => {
  it("3x2 da una promozione compra 2 prendi 1", () => {
    expect(
      offerBadges({ offers: [{ promotion_id: "p", type: "buyget", buy_qty: 2, get_qty: 1, percent: 100 }] })
    ).toEqual([{ kind: "buyget", buy: 2, get: 1, total: 3, percent: 100 }])
  })

  it("scaglione per quantità: il primo con almeno l'1% di sconto", () => {
    expect(
      offerBadges({
        tiers: [
          { min: 2, amount: 9.95 },
          { min: 3, amount: 8 },
          { min: 10, amount: 6 },
        ],
        unitAmount: 10,
      })
    ).toEqual([{ kind: "tier", min: 3, percent: 20 }])
    expect(offerBadges({ tiers: [{ min: 3, amount: 8 }], unitAmount: null })).toEqual([])
  })

  it("ordine e limite: prima 3x2, poi percentuale, importo, scaglione", () => {
    const badges = offerBadges({
      offers: [
        { promotion_id: "a", type: "fixed", value: 5, currency_code: "eur" },
        { promotion_id: "b", type: "percentage", value: 15 },
        { promotion_id: "c", type: "buyget", buy_qty: 2, get_qty: 1, percent: 100 },
      ],
      tiers: [{ min: 3, amount: 8 }],
      unitAmount: 10,
      max: 3,
    })
    expect(badges.map((b) => b.kind)).toEqual(["buyget", "percent", "fixed"])
    expect(offerBadges({ offers: [{ promotion_id: "b", type: "percentage", value: 15 }], max: 0 })).toEqual([])
  })

  it("scarta offerte senza valore", () => {
    expect(offerBadges({ offers: [{ promotion_id: "b", type: "percentage", value: 0 }] })).toEqual([])
  })
})
