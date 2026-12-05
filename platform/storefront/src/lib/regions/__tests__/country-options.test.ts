import { describe, expect, it } from "vitest"
import { buildCountryOptions, pathWithoutCountry } from "../country-options"

const europe = {
  id: "reg_eu",
  name: "Europe",
  currency_code: "eur",
  countries: [
    { iso_2: "it", display_name: "Italy" },
    { iso_2: "de", display_name: "Germany" },
    { iso_2: "FR", display_name: "France" },
  ],
}

describe("buildCountryOptions", () => {
  it("elenca i paesi delle region, ordinati per nome, con region e valuta", () => {
    expect(buildCountryOptions([europe])).toEqual([
      { countryCode: "fr", label: "France", regionId: "reg_eu", currencyCode: "EUR" },
      { countryCode: "de", label: "Germany", regionId: "reg_eu", currencyCode: "EUR" },
      { countryCode: "it", label: "Italy", regionId: "reg_eu", currencyCode: "EUR" },
    ])
  })

  it("non duplica un paese presente in più region (vince la prima)", () => {
    const swiss = { id: "reg_ch", currency_code: "chf", countries: [{ iso_2: "it", display_name: "Italia" }] }
    const options = buildCountryOptions([europe, swiss])
    expect(options.filter((o) => o.countryCode === "it")).toEqual([
      { countryCode: "it", label: "Italy", regionId: "reg_eu", currencyCode: "EUR" },
    ])
  })

  it("usa name o il codice se manca display_name, e ignora paesi senza codice", () => {
    const options = buildCountryOptions([
      { id: "r", currency_code: null, countries: [{ iso_2: "se", name: "Sweden" }, { iso_2: "dk" }, { iso_2: null }] },
    ])
    expect(options.map((o) => [o.countryCode, o.label, o.currencyCode])).toEqual([
      ["dk", "DK", ""],
      ["se", "Sweden", ""],
    ])
  })
})

describe("pathWithoutCountry", () => {
  it.each([
    ["/it/products/zaino", "it", "/products/zaino"],
    ["/it", "it", ""],
    ["/IT/store", "it", "/store"],
    ["/", "it", ""],
    ["/italia/store", "it", "/italia/store"],
  ])("%s senza %s → %s", (path, code, expected) => {
    expect(pathWithoutCountry(path, code)).toBe(expected)
  })
})
