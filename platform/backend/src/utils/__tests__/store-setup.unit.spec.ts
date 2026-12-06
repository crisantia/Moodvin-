import { missingDefaultTaxRates, missingIds, unknownVatCountries } from "../store-setup";

describe("missingDefaultTaxRates", () => {
  it("crea l'aliquota ordinaria per i paesi che non ne hanno una", () => {
    expect(
      missingDefaultTaxRates([
        { id: "txreg_it", country_code: "it", tax_rates: [] },
        { id: "txreg_de", country_code: "DE" },
      ])
    ).toEqual([
      { tax_region_id: "txreg_it", name: "IVA IT 22%", code: "VAT-IT", rate: 22, is_default: true },
      { tax_region_id: "txreg_de", name: "IVA DE 19%", code: "VAT-DE", rate: 19, is_default: true },
    ]);
  });

  it("è idempotente: non tocca le regioni che hanno già un'aliquota predefinita", () => {
    expect(
      missingDefaultTaxRates([{ id: "txreg_it", country_code: "it", tax_rates: [{ is_default: true }] }])
    ).toEqual([]);
  });

  it("ignora province e paesi senza aliquota nota", () => {
    expect(
      missingDefaultTaxRates([
        { id: "txreg_prov", country_code: "it", province_code: "it-bz" },
        { id: "txreg_us", country_code: "us" },
      ])
    ).toEqual([]);
    expect(unknownVatCountries([{ id: "a", country_code: "us" }, { id: "b", country_code: "it" }])).toEqual(["us"]);
  });
});

describe("missingIds", () => {
  it("restituisce solo gli id da aggiungere, senza doppioni", () => {
    expect(missingIds(["a", "b", "b", "c"], ["b"])).toEqual(["a", "c"]);
    expect(missingIds([], ["a"])).toEqual([]);
  });
});
