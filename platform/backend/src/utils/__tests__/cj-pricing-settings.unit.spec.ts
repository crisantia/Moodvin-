import {
  DEFAULT_PRICING_SETTINGS,
  landedCostEur,
  marginBreakdown,
  normalizePricingSettings,
  paymentFeeEur,
  pricingSettingsFromEnv,
  retailPriceFromRule,
  tierMultiplier,
} from "../cj/pricing";

const s = normalizePricingSettings({ ...DEFAULT_PRICING_SETTINGS, usd_to_eur: 1 });

describe("tierMultiplier", () => {
  it("sceglie la fascia giusta, l'ultima senza limite", () => {
    expect(tierMultiplier(5, s.tiers)).toBe(3.5);
    expect(tierMultiplier(10, s.tiers)).toBe(3.5);
    expect(tierMultiplier(10.01, s.tiers)).toBe(2.5);
    expect(tierMultiplier(50, s.tiers)).toBe(2);
    expect(tierMultiplier(500, s.tiers)).toBe(1.6);
  });
});

describe("landedCostEur", () => {
  it("somma la spedizione solo se il prezzo la include", () => {
    expect(landedCostEur(2, 8, s)).toBe(10);
    expect(landedCostEur(2, 8, { ...s, include_shipping_in_price: false })).toBe(2);
    expect(landedCostEur(2, null, s)).toBe(2);
  });
});

describe("retailPriceFromRule", () => {
  it("costo atterrato × fascia, con finale .99", () => {
    // 2 + 8 = 10 € → ×3,5 = 35 → 35,99
    expect(retailPriceFromRule(2, 8, s)).toBe(35.99);
  });

  it("garantisce il margine minimo netto di IVA e commissioni anche dopo l'arrotondamento", () => {
    const cheap = { ...s, tiers: [{ max_cost_eur: null, multiplier: 1 }] };
    const price = retailPriceFromRule(1, 0, cheap);
    expect(marginBreakdown(price, 1, 0, cheap).margin_eur).toBeGreaterThanOrEqual(cheap.min_margin_eur);
    expect(marginBreakdown(price, 1, 0, cheap).below_min_margin).toBe(false);
  });

  it("rifiuta costi non validi", () => {
    expect(() => retailPriceFromRule(Number.NaN, 0, s)).toThrow();
  });
});

describe("marginBreakdown", () => {
  it("scompone incasso, costi, commissioni e margine", () => {
    // 24,40 € lordi → 20,00 netti; costo 5, spedizione 3, commissioni 24,40·2,5% + 0,25 = 0,86
    expect(marginBreakdown(24.4, 5, 3, s)).toEqual({
      net_revenue: 20,
      cost_eur: 5,
      shipping_eur: 3,
      fees_eur: 0.86,
      margin_eur: 11.14,
      margin_percent: 55.7,
      below_cost: false,
      below_min_margin: false,
    });
  });

  it("segnala prezzi sotto costo e sotto il margine minimo", () => {
    expect(marginBreakdown(5, 5, 3, s)).toMatchObject({ below_cost: true, below_min_margin: true });
    expect(marginBreakdown(14, 5, 3, s)).toMatchObject({ below_cost: false, below_min_margin: true });
  });

  it("con la spedizione esclusa dal prezzo non la conta nel margine", () => {
    expect(marginBreakdown(24.4, 5, 3, { ...s, include_shipping_in_price: false }).shipping_eur).toBe(0);
  });
});

describe("normalizePricingSettings", () => {
  it("ordina le fasce, scarta quelle non valide e limita i valori", () => {
    const n = normalizePricingSettings({
      tiers: [{ max_cost_eur: null, multiplier: 1.5 }, { max_cost_eur: 20, multiplier: 3 }, { max_cost_eur: 5, multiplier: 0 }],
      vat_rate: 5,
      ending: 0.5 as never,
    });
    expect(n.tiers).toEqual([{ max_cost_eur: 20, multiplier: 3 }, { max_cost_eur: null, multiplier: 1.5 }]);
    expect(n.vat_rate).toBe(1);
    expect(n.ending).toBe(0.99);
  });

  it("senza fasce valide torna a quelle predefinite", () => {
    expect(normalizePricingSettings({ tiers: [] }).tiers).toEqual(DEFAULT_PRICING_SETTINGS.tiers);
  });
});

describe("pricingSettingsFromEnv", () => {
  it("CJ_PRICE_MULTIPLIER impostato = moltiplicatore unico (compatibilità)", () => {
    expect(pricingSettingsFromEnv({ CJ_PRICE_MULTIPLIER: "3" }).tiers).toEqual([{ max_cost_eur: null, multiplier: 3 }]);
    expect(pricingSettingsFromEnv({}).tiers).toEqual(DEFAULT_PRICING_SETTINGS.tiers);
  });
});

describe("paymentFeeEur", () => {
  it("percentuale più fisso", () => {
    expect(paymentFeeEur(100, s)).toBe(2.75);
  });
});
