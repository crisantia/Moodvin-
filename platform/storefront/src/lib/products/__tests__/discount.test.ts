import { describe, expect, it } from "vitest"
import { discountInfo, toShownUnits } from "../discount"

describe("discountInfo (Omnibus)", () => {
  it("B2C: lo sconto si calcola sul prezzo più basso dei 30 giorni precedenti", () => {
    expect(discountInfo({ current: 30, original: 40, lowestPrior: 35, omnibus: true })).toEqual({
      reference: 35,
      percent: 14,
      savings: 5,
      source: "lowest30",
    })
  })
  it("se il prezzo più basso recente non è superiore all'attuale, nessuno sconto annunciato", () => {
    expect(discountInfo({ current: 30, original: 40, lowestPrior: 29, omnibus: true })).toBeNull()
    expect(discountInfo({ current: 30, original: 40, lowestPrior: 30, omnibus: true })).toBeNull()
  })
  it("senza storico usa il prezzo di listino", () => {
    expect(discountInfo({ current: 29.99, original: 39.99, lowestPrior: null, omnibus: true })).toEqual({
      reference: 39.99,
      percent: 25,
      savings: 10,
      source: "list",
    })
  })
  it("B2B (netto): niente Omnibus, riferimento il listino", () => {
    expect(discountInfo({ current: 80, original: 100, lowestPrior: 85, omnibus: false })?.reference).toBe(100)
  })
  it("niente sconto senza riduzione reale o con dati non validi", () => {
    expect(discountInfo({ current: 40, original: 40, omnibus: true })).toBeNull()
    expect(discountInfo({ current: 40, original: null, omnibus: true })).toBeNull()
    expect(discountInfo({ current: 99.6, original: 100, omnibus: false })).toBeNull()
    expect(discountInfo({ current: Number.NaN, original: 10, omnibus: true })).toBeNull()
  })
})

describe("toShownUnits", () => {
  it("converte l'importo dello storico come il prezzo mostrato", () => {
    expect(toShownUnits(122, 100, 100)).toBe(122)
    expect(toShownUnits(122, 122, 100)).toBe(100)
    expect(toShownUnits(null, 100, 100)).toBeNull()
    expect(toShownUnits(50, 0, 0)).toBeNull()
  })
})
