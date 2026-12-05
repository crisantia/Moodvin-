import { describe, expect, it } from "vitest"
import {
  classifyFirstSegment,
  isLocale,
  LOCALES,
  parseAcceptLanguage,
  resolveCountry,
  resolveLocale,
  safeReturnPath,
  stripFirstSegment,
  suggestedLocaleForCountry,
} from "../locales"

const COUNTRIES = ["it", "fr", "de", "es", "dk", "se", "gb"]

describe("isLocale", () => {
  it("riconosce solo le lingue ammesse", () => {
    expect(isLocale("de")).toBe(true)
    expect(isLocale("pt")).toBe(false)
    expect(isLocale("de", ["it", "en"])).toBe(false)
    expect(isLocale(undefined)).toBe(false)
  })
})

describe("parseAcceptLanguage", () => {
  it("ordina per peso e tiene solo la lingua", () => {
    expect(parseAcceptLanguage("de-CH,fr;q=0.9,en;q=0.8,*;q=0.1")).toEqual(["de", "fr", "en"])
  })
  it("gestisce header vuoti o malformati", () => {
    expect(parseAcceptLanguage(null)).toEqual([])
    expect(parseAcceptLanguage("en;q=0, ;q=x")).toEqual([])
  })
})

describe("suggestedLocaleForCountry", () => {
  it("propone la lingua del paese, l'inglese per gli altri", () => {
    expect(suggestedLocaleForCountry("CH")).toBe("de")
    expect(suggestedLocaleForCountry("be")).toBe("fr")
    expect(suggestedLocaleForCountry("dk")).toBe("en")
  })
  it("non propone lingue che il negozio non ha", () => {
    expect(suggestedLocaleForCountry("dk", ["it", "de"])).toBeUndefined()
  })
})

describe("resolveLocale", () => {
  const base = { allowed: LOCALES, fallback: "it" as const }

  it("la scelta salvata vince su tutto", () => {
    expect(resolveLocale({ ...base, cookieLocale: "es", countryCode: "de", acceptLanguage: "fr" })).toBe("es")
  })
  it("poi la lingua del paese scelto", () => {
    expect(resolveLocale({ ...base, countryCode: "de", acceptLanguage: "fr" })).toBe("de")
  })
  it("un paese senza lingua propria non decide: conta il browser", () => {
    expect(resolveLocale({ ...base, countryCode: "dk", acceptLanguage: "fr-FR,en" })).toBe("fr")
  })
  it("poi la lingua del browser, altrimenti la predefinita", () => {
    expect(resolveLocale({ ...base, acceptLanguage: "pt-BR,es;q=0.5" })).toBe("es")
    expect(resolveLocale({ ...base, acceptLanguage: "pt-BR" })).toBe("it")
  })
  it("ignora una scelta salvata non valida", () => {
    expect(resolveLocale({ ...base, cookieLocale: "xx" })).toBe("it")
  })
})

describe("resolveCountry", () => {
  it("usa il paese salvato se il negozio vende lì", () => {
    expect(resolveCountry({ cookieCountry: "DE", available: COUNTRIES, fallback: "it" })).toBe("de")
  })
  it("altrimenti il predefinito, o il primo disponibile", () => {
    expect(resolveCountry({ cookieCountry: "us", available: COUNTRIES, fallback: "it" })).toBe("it")
    expect(resolveCountry({ available: ["fr"], fallback: "it" })).toBe("fr")
  })
})

describe("classifyFirstSegment", () => {
  it("le lingue vincono sui paesi con lo stesso codice", () => {
    expect(classifyFirstSegment("it", LOCALES, COUNTRIES)).toEqual({ kind: "locale", locale: "it" })
  })
  it("riconosce i vecchi URL con un paese che non è una lingua", () => {
    expect(classifyFirstSegment("GB", LOCALES, COUNTRIES)).toEqual({ kind: "legacy-country", countryCode: "gb" })
  })
  it("tutto il resto non ha lingua", () => {
    expect(classifyFirstSegment("store", LOCALES, COUNTRIES)).toEqual({ kind: "none" })
    expect(classifyFirstSegment(undefined, LOCALES, COUNTRIES)).toEqual({ kind: "none" })
  })
})

describe("stripFirstSegment", () => {
  it.each([
    ["/it/products/zaino", "it", "/products/zaino"],
    ["/it", "it", ""],
    ["/IT/store", "it", "/store"],
    ["/", "it", ""],
    ["/italia/store", "it", "/italia/store"],
  ])("%s senza %s → %s", (path, segment, expected) => {
    expect(stripFirstSegment(path, segment)).toBe(expected)
  })
})

describe("safeReturnPath", () => {
  it.each([
    ["/products/zaino", "/products/zaino"],
    ["/", ""],
    ["", ""],
    [null, ""],
    ["//evil.example.com", ""],
    ["https://evil.example.com", ""],
    ["/\\evil.example.com", ""],
    ["/store\r\nSet-Cookie: x", ""],
  ])("%s → %s", (input, expected) => {
    expect(safeReturnPath(input as string | null)).toBe(expected)
  })
})
