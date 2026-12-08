import { basePriceEur, priceListPriceEur, replaceBaseEurPrice } from "../cj/price-rows";

const prices = [
  { id: "p_usd", amount: 10, currency_code: "usd" },
  { id: "p_tier", amount: 6.99, currency_code: "eur", min_quantity: 5 },
  { id: "p_base", amount: 7.99, currency_code: "eur", min_quantity: null },
  { id: "p_region", amount: 8.5, currency_code: "eur", rules_count: 1, price_rules: [{ attribute: "region_id", value: "reg_1" }] },
  { id: "p_b2b", amount: 6.5, currency_code: "eur", price_list_id: "plist_b2b" },
];

describe("basePriceEur", () => {
  it("trova il prezzo base in euro ignorando scaglioni, valute e region", () => {
    expect(basePriceEur(prices)).toBe(7.99);
    expect(basePriceEur([{ id: "x", amount: 5, currency_code: "usd" }])).toBeNull();
    expect(basePriceEur(null)).toBeNull();
  });
});

describe("replaceBaseEurPrice", () => {
  it("cambia solo il prezzo base e conserva gli altri con id e regole", () => {
    expect(replaceBaseEurPrice(prices, 9.99)).toEqual([
      { id: "p_usd", amount: 10, currency_code: "usd" },
      { id: "p_tier", amount: 6.99, currency_code: "eur", min_quantity: 5 },
      { id: "p_base", amount: 9.99, currency_code: "eur" },
      { id: "p_region", amount: 8.5, currency_code: "eur", rules: { region_id: "reg_1" } },
    ]);
  });
  it("aggiunge il prezzo base in euro se manca", () => {
    expect(replaceBaseEurPrice([{ id: "p_usd", amount: 10, currency_code: "usd" }], 4.99)).toEqual([
      { id: "p_usd", amount: 10, currency_code: "usd" },
      { amount: 4.99, currency_code: "eur" },
    ]);
  });
});

describe("priceListPriceEur", () => {
  it("legge il prezzo del listino; i prezzi di listino non diventano mai il prezzo base", () => {
    expect(priceListPriceEur(prices, "plist_b2b")).toBe(6.5);
    expect(priceListPriceEur(prices, null)).toBeNull();
    expect(basePriceEur([{ id: "p_b2b", amount: 6.5, currency_code: "eur", price_list_id: "plist_b2b" }])).toBeNull();
    expect(replaceBaseEurPrice(prices, 9.99).some((p) => p.id === "p_b2b")).toBe(false);
  });
});
