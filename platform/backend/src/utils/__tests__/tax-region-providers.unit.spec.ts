import {
  buildMissingTaxProviderUpdates,
  DEFAULT_TAX_PROVIDER_ID,
} from "../tax-region-providers";

describe("buildMissingTaxProviderUpdates", () => {
  const regions = [
    { id: "txreg_it", country_code: "it", provider_id: null },
    { id: "txreg_fr", country_code: "fr", provider_id: "tp_custom" },
  ];

  it("assegna il provider di default solo alle regioni che non ne hanno", () => {
    expect(buildMissingTaxProviderUpdates(regions)).toEqual([
      { id: "txreg_it", provider_id: DEFAULT_TAX_PROVIDER_ID },
    ]);
  });

  it("usa il provider indicato", () => {
    expect(buildMissingTaxProviderUpdates(regions, "tp_avalara")).toEqual([
      { id: "txreg_it", provider_id: "tp_avalara" },
    ]);
  });

  it("non produce aggiornamenti se tutte le regioni hanno un provider", () => {
    expect(buildMissingTaxProviderUpdates([regions[1]])).toEqual([]);
  });
});
