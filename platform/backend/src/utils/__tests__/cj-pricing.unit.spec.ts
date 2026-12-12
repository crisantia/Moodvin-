import { DEFAULT_PRICING_RULE, marginEur, pricingRuleFromEnv, retailPriceEur, roundUpToEnding } from "../cj/pricing";

describe("roundUpToEnding", () => {
  it("arrotonda per eccesso al finale scelto", () => {
    expect(roundUpToEnding(23.4, 0.99)).toBe(23.99);
    expect(roundUpToEnding(23.99, 0.99)).toBe(23.99);
    expect(roundUpToEnding(24.0, 0.99)).toBe(24.99);
    expect(roundUpToEnding(23.4, 0.9)).toBe(23.9);
    expect(roundUpToEnding(23.4, 0)).toBe(24);
    expect(roundUpToEnding(0.5, 0.99)).toBe(0.99);
  });
});

describe("retailPriceEur", () => {
  const rule = { ...DEFAULT_PRICING_RULE, multiplier: 2.5, minMarginEur: 5, usdToEur: 0.9, vatRate: 0.22 };

  it("applica il moltiplicatore sul costo in euro", () => {
    // 10 $ → 9 € → × 2,5 = 22,50 → 22,99
    expect(retailPriceEur(10, rule)).toBe(22.99);
  });

  it("garantisce il margine minimo sui prodotti economici", () => {
    // 1 $ → 0,90 €; × 2,5 = 2,25 ma minimo (0,90 + 5) × 1,22 = 7,198 → 7,99
    expect(retailPriceEur(1, rule)).toBe(7.99);
    expect(marginEur(7.99, 1, rule)).toBeGreaterThanOrEqual(5);
  });

  it("rifiuta costi non validi", () => {
    expect(() => retailPriceEur(Number.NaN, rule)).toThrow();
    expect(() => retailPriceEur(-1, rule)).toThrow();
  });
});

describe("pricingRuleFromEnv", () => {
  it("legge le variabili e usa i predefiniti per quelle assenti o errate", () => {
    expect(pricingRuleFromEnv({ CJ_PRICE_MULTIPLIER: "3", CJ_PRICE_ENDING: "0.9", CJ_USD_TO_EUR: "x" })).toEqual({
      ...DEFAULT_PRICING_RULE,
      multiplier: 3,
      ending: 0.9,
    });
  });
});
