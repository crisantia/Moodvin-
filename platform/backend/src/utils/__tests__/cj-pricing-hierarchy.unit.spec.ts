import {
  applyCategoryOverride,
  b2bPriceFromB2c,
  DEFAULT_PRICING_SETTINGS,
  marginBreakdown,
  normalizePricingSettings,
  resolveCategoryRule,
  resolveVariantPrice,
  retailPriceFromRule,
  type CategoryNode,
  type CategoryPricingRule,
} from "../cj/pricing";

const global = normalizePricingSettings({ ...DEFAULT_PRICING_SETTINGS, usd_to_eur: 1, include_shipping_in_price: false });

// Animali > Cani > Ciotole ; Animali > Gatti ; Casa (senza regola)
const categories: CategoryNode[] = [
  { id: "animali", parent_category_id: null },
  { id: "cani", parent_category_id: "animali" },
  { id: "ciotole", parent_category_id: "cani" },
  { id: "gatti", parent_category_id: "animali" },
  { id: "casa", parent_category_id: null },
];
const rules: CategoryPricingRule[] = [
  { category_id: "animali", settings: { multiplier: 3, min_margin_eur: 4 }, active: true },
  { category_id: "gatti", settings: { multiplier: 2, min_margin_eur: 8 }, active: true },
  { category_id: "casa", settings: { multiplier: 9 }, active: false },
];
const ctx = { global, categories, rules };

describe("resolveCategoryRule", () => {
  it("eredita la regola dall'antenato più vicino", () => {
    expect(resolveCategoryRule(["ciotole"], categories, rules, global)).toMatchObject({ category_id: "animali", from_category_id: "ciotole" });
  });

  it("la regola della categoria stessa batte quella del padre", () => {
    expect(resolveCategoryRule(["gatti"], categories, rules, global)?.category_id).toBe("gatti");
  });

  it("più categorie: vince la più profonda", () => {
    // ciotole (profondità 3, regola ereditata da animali) batte gatti (profondità 2)
    expect(resolveCategoryRule(["gatti", "ciotole"], categories, rules, global)?.category_id).toBe("animali");
  });

  it("più categorie alla stessa profondità: vince il margine minimo più alto", () => {
    const r = resolveCategoryRule(["cani", "gatti"], categories, rules, global);
    expect(r?.category_id).toBe("gatti");
    expect(r?.settings.min_margin_eur).toBe(8);
  });

  it("ignora le regole disattivate e i cicli nei padri", () => {
    expect(resolveCategoryRule(["casa"], categories, rules, global)).toBeNull();
    const loop = [{ id: "a", parent_category_id: "b" }, { id: "b", parent_category_id: "a" }];
    expect(resolveCategoryRule(["a"], loop, rules, global)).toBeNull();
  });
});

describe("resolveVariantPrice", () => {
  const v = { cost_usd: 10, shipping_usd: null, category_ids: ["ciotole"] };

  it("regola di categoria", () => {
    const r = resolveVariantPrice(v, ctx);
    expect(r.source).toBe("category:animali");
    expect(r.price).toBe(30.99);
  });

  it("prezzo manuale prima di tutto, ma con le regole della categoria per i margini", () => {
    const r = resolveVariantPrice({ ...v, manual_price: 24.5 }, ctx);
    expect(r).toMatchObject({ price: 24.5, source: "manual" });
    expect(r.settings.min_margin_eur).toBe(4);
  });

  it("senza categorie con regola usa la regola globale", () => {
    const r = resolveVariantPrice({ ...v, category_ids: ["casa"] }, ctx);
    expect(r.source).toBe("global");
    expect(r.price).toBe(retailPriceFromRule(10, null, global));
    expect(resolveVariantPrice({ ...v, category_ids: [] }, ctx).source).toBe("global");
  });
});

describe("applyCategoryOverride", () => {
  it("i campi vuoti restano quelli globali", () => {
    const s = applyCategoryOverride(global, { min_margin_eur: null, ending: 0 });
    expect(s.tiers).toEqual(global.tiers);
    expect(s.min_margin_eur).toBe(global.min_margin_eur);
    expect(s.ending).toBe(0);
  });
});

describe("b2bPriceFromB2c", () => {
  it("applica lo sconto in percentuale", () => {
    expect(b2bPriceFromB2c(40, 5, null, { ...global, b2b_discount_percent: 10 })).toBe(36);
  });

  it("non scende mai sotto il margine minimo (pavimento sul costo)", () => {
    const s = { ...global, b2b_discount_percent: 50 };
    const price = b2bPriceFromB2c(20, 10, null, s);
    expect(price).toBeGreaterThan(10);
    expect(marginBreakdown(price, 10, null, s).margin_eur).toBeGreaterThanOrEqual(s.min_margin_eur - 0.01);
  });

  it("mai sopra il prezzo B2C, e senza sconto è uguale", () => {
    expect(b2bPriceFromB2c(12, 10, null, { ...global, b2b_discount_percent: 30 })).toBe(12);
    expect(b2bPriceFromB2c(29.99, 5, null, global)).toBe(29.99);
  });
});
