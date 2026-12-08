import { isLiveAutomaticPromotion, offerForProduct, offersByProduct, type OfferPromotionLike } from "../product-offers";

const now = new Date("2026-12-08T12:00:00Z");
const ctx = { now, currency_code: "eur", region_id: "reg_IT" };
const product = { id: "prod_1", category_ids: ["pcat_cani"], collection_id: "pcol_inverno", tag_ids: [] };
const rule = (attribute: string, values: string[], operator = "in") => ({ attribute, operator, values: values.map((value) => ({ value })) });

const base = (over: Partial<OfferPromotionLike> = {}, method: Partial<NonNullable<OfferPromotionLike["application_method"]>> = {}): OfferPromotionLike => ({
  id: "promo_1",
  type: "standard",
  status: "active",
  is_automatic: true,
  campaign: null,
  rules: [],
  ...over,
  application_method: {
    type: "percentage",
    target_type: "items",
    allocation: "each",
    value: 20,
    target_rules: [rule("items.product.id", ["prod_1"])],
    ...method,
  },
});

describe("isLiveAutomaticPromotion", () => {
  it("solo automatiche, attive e dentro le date", () => {
    expect(isLiveAutomaticPromotion(base(), now)).toBe(true);
    expect(isLiveAutomaticPromotion(base({ is_automatic: false }), now)).toBe(false);
    expect(isLiveAutomaticPromotion(base({ status: "draft" }), now)).toBe(false);
    expect(isLiveAutomaticPromotion(base({ campaign: { starts_at: "2026-12-09T00:00:00Z" } }), now)).toBe(false);
    expect(isLiveAutomaticPromotion(base({ campaign: { ends_at: "2026-12-08T11:00:00Z" } }), now)).toBe(false);
    expect(isLiveAutomaticPromotion(base({ campaign: { starts_at: "2026-12-01", ends_at: "2026-12-31" } }), now)).toBe(true);
  });
});

describe("offerForProduct", () => {
  it("percentuale sul prodotto, sulla categoria o sulla collezione", () => {
    expect(offerForProduct(base(), product, ctx)).toEqual({ promotion_id: "promo_1", type: "percentage", value: 20 });
    expect(offerForProduct(base({}, { target_rules: [rule("items.product.categories.id", ["pcat_cani"])] }), product, ctx)).not.toBeNull();
    expect(offerForProduct(base({}, { target_rules: [rule("items.product.collection_id", ["pcol_inverno"])] }), product, ctx)).not.toBeNull();
    expect(offerForProduct(base({}, { target_rules: [rule("items.product.id", ["prod_2"])] }), product, ctx)).toBeNull();
    expect(offerForProduct(base({}, { target_rules: [rule("items.product.id", ["prod_2"], "ne")] }), product, ctx)).not.toBeNull();
  });

  it("mai promozioni con codice", () => {
    expect(offerForProduct(base({ is_automatic: false, }), product, ctx)).toBeNull();
  });

  it("3x2: compra 2, il terzo gratis sullo stesso prodotto", () => {
    const promo = base(
      { type: "buyget" },
      { value: 100, buy_rules_min_quantity: 2, apply_to_quantity: 1, buy_rules: [rule("items.product.id", ["prod_1"])] }
    );
    expect(offerForProduct(promo, product, ctx)).toEqual({ promotion_id: "promo_1", type: "buyget", buy_qty: 2, get_qty: 1, percent: 100 });
    // Omaggio su un altro prodotto: l'etichetta sarebbe ambigua.
    const other = base({ type: "buyget" }, { value: 100, buy_rules_min_quantity: 2, apply_to_quantity: 1, buy_rules: [rule("items.product.id", ["prod_1"])], target_rules: [rule("items.product.id", ["prod_9"])] });
    expect(offerForProduct(other, product, ctx)).toBeNull();
  });

  it("importo fisso solo per pezzo e nella valuta del visitatore", () => {
    expect(offerForProduct(base({}, { type: "fixed", value: 5, currency_code: "EUR" }), product, ctx)).toEqual({
      promotion_id: "promo_1",
      type: "fixed",
      value: 5,
      currency_code: "eur",
    });
    expect(offerForProduct(base({}, { type: "fixed", value: 5, currency_code: "usd" }), product, ctx)).toBeNull();
    expect(offerForProduct(base({}, { type: "fixed", value: 5, currency_code: "eur", allocation: "across" }), product, ctx)).toBeNull();
  });

  it("ordine intero: solo in percentuale; spedizione mai", () => {
    expect(offerForProduct(base({}, { target_type: "order", target_rules: [] }), product, ctx)).not.toBeNull();
    expect(offerForProduct(base({}, { target_type: "order", type: "fixed", value: 5, currency_code: "eur" }), product, ctx)).toBeNull();
    expect(offerForProduct(base({}, { target_type: "shipping_methods" }), product, ctx)).toBeNull();
  });

  it("condizioni sul visitatore: region nota sì, gruppo clienti no", () => {
    expect(offerForProduct(base({ rules: [rule("region.id", ["reg_IT"])] }), product, ctx)).not.toBeNull();
    expect(offerForProduct(base({ rules: [rule("region.id", ["reg_DE"])] }), product, ctx)).toBeNull();
    expect(offerForProduct(base({ rules: [rule("customer.groups.id", ["cusgroup_vip"])] }), product, ctx)).toBeNull();
  });
});

describe("offersByProduct", () => {
  it("per tipo tiene l'offerta migliore", () => {
    const result = offersByProduct(
      [base({ id: "a" }, { value: 10 }), base({ id: "b" }, { value: 25 })],
      [product, { id: "prod_2" }],
      ctx
    );
    expect(result.prod_1).toEqual([{ promotion_id: "b", type: "percentage", value: 25 }]);
    expect(result.prod_2).toEqual([]);
  });
});
