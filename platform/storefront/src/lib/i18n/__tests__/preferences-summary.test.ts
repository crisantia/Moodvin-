import { describe, expect, it } from "vitest"
import {
  countryDisplayName,
  currencySymbol,
  formatPreferencesSummary,
  preferencesSummary,
} from "../preferences-summary"

describe("countryDisplayName", () => {
  it("scrive il paese nella lingua della pagina", () => {
    expect(countryDisplayName("it", "it")).toBe("Italia")
    expect(countryDisplayName("de", "it")).toBe("Germania")
    expect(countryDisplayName("de", "de")).toBe("Deutschland")
    expect(countryDisplayName("fr", "en")).toBe("France")
  })

  it("accetta maiuscole e spazi", () => {
    expect(countryDisplayName(" IT ", "en")).toBe("Italy")
  })

  it("usa l'etichetta di ripiego per codici sconosciuti", () => {
    expect(countryDisplayName("qq", "it", "Paese X")).toBe("Paese X")
    expect(countryDisplayName("not-a-code", "it", "Paese Y")).toBe("Paese Y")
  })

  it("senza ripiego mostra il codice", () => {
    expect(countryDisplayName("qq", "it")).toBe("QQ")
  })
})

describe("currencySymbol", () => {
  it("usa il simbolo breve", () => {
    expect(currencySymbol("eur", "it")).toBe("€")
    expect(currencySymbol("EUR", "de")).toBe("€")
    expect(currencySymbol("gbp", "en")).toBe("£")
    expect(currencySymbol("usd", "it")).toBe("$")
  })

  it("restituisce il codice se la valuta non è valida", () => {
    expect(currencySymbol("xx1", "it")).toBe("XX1")
  })
})

describe("preferencesSummary", () => {
  it("compone paese, lingua e valuta", () => {
    const summary = preferencesSummary({ countryCode: "it", countryLabel: "Italy", currencyCode: "eur", locale: "it" })
    expect(summary).toEqual({ country: "Italia", language: "Italiano", currency: "€" })
    expect(formatPreferencesSummary(summary)).toBe("Italia · Italiano · €")
  })

  it("segue la lingua della pagina", () => {
    const summary = preferencesSummary({ countryCode: "at", currencyCode: "eur", locale: "de" })
    expect(formatPreferencesSummary(summary)).toBe("Österreich · Deutsch · €")
  })
})
