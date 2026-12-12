import { DEFAULT_PRICING_RULE } from "../cj/pricing";
import { matchVariantLinks, resolvePricingRule, stockForCountry, toCatalogItem } from "../cj/import-helpers";

describe("resolvePricingRule", () => {
  it("unisce ambiente e sovrascritture valide, ignorando quelle non valide", () => {
    const rule = resolvePricingRule({ CJ_PRICE_MULTIPLIER: "3" }, { minMarginEur: 8, usdToEur: undefined });
    expect(rule).toEqual({ ...DEFAULT_PRICING_RULE, multiplier: 3, minMarginEur: 8 });
  });
  it("non accetta moltiplicatori o cambi non positivi", () => {
    const rule = resolvePricingRule({}, { multiplier: 0, usdToEur: -1 });
    expect(rule.multiplier).toBe(DEFAULT_PRICING_RULE.multiplier);
    expect(rule.usdToEur).toBe(DEFAULT_PRICING_RULE.usdToEur);
  });
});

describe("matchVariantLinks", () => {
  const records = [
    { id: "cjvar_1", cj_vid: "v1" },
    { id: "cjvar_2", cj_vid: "v2" },
  ];
  it("abbina per metadata.cj_vid e poi per SKU, senza doppioni", () => {
    expect(
      matchVariantLinks(
        [
          { id: "variant_a", sku: "X", metadata: { cj_vid: "v1" } },
          { id: "variant_b", sku: "SKU-2", metadata: null },
          { id: "variant_c", sku: "SKU-1", metadata: null },
          { id: "variant_d", sku: "nope" },
        ],
        records,
        { v1: "SKU-1", v2: "SKU-2" }
      )
    ).toEqual([
      { product_variant_id: "variant_a", cj_variant_id: "cjvar_1" },
      { product_variant_id: "variant_b", cj_variant_id: "cjvar_2" },
    ]);
  });
});

describe("stockForCountry", () => {
  it("somma le righe del paese, ignorando valori non validi", () => {
    expect(
      stockForCountry(
        [
          { vid: "v", countryCode: "CN", totalInventoryNum: 100 },
          { vid: "v", countryCode: "cn", totalInventoryNum: 20 },
          { vid: "v", countryCode: "DE", totalInventoryNum: 5 },
          { vid: "v", countryCode: "CN", totalInventoryNum: null, cjInventoryNum: -3 },
        ],
        "CN"
      )
    ).toBe(120);
  });
});

describe("toCatalogItem", () => {
  it("prende il prezzo minimo degli intervalli", () => {
    expect(toCatalogItem({ id: "p", nameEn: "Bowl", sellPrice: "3.20 -- 5.10", warehouseInventoryNum: 9 })).toEqual({
      id: "p",
      name: "Bowl",
      image: null,
      price_usd: 3.2,
      stock: 9,
    });
  });
});

import { withInventories } from "../cj/import-helpers";

describe("withInventories", () => {
  it("aggiunge le giacenze lette a parte, senza toccare le varianti senza dati", () => {
    const product = { pid: "p", variants: [{ vid: "a", inventories: null }, { vid: "b", inventories: [{ countryCode: "DE", totalInventory: 3 }] }] };
    const merged = withInventories(product, { a: [{ countryCode: "CN", totalInventory: 27219 }] });
    expect(merged.variants[0].inventories).toEqual([{ countryCode: "CN", totalInventory: 27219 }]);
    expect(merged.variants[1].inventories).toEqual([{ countryCode: "DE", totalInventory: 3 }]);
  });
});
