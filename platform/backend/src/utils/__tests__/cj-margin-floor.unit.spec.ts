import {
  capLineDiscount,
  floorUnitGrossEur,
  marginCappedMetadata,
  matchesPromotionRules,
  worstCaseUnitPrice,
  type MarginLineInput,
  type ProductFacts,
} from "../cj/margin-floor"
import { DEFAULT_PRICING_SETTINGS, marginBreakdown, minimumGrossEur } from "../cj/pricing"

const S = DEFAULT_PRICING_SETTINGS
// Costo 10 USD + spedizione 5 USD → 13,80 € atterrati.
const COST = 10
const SHIP = 5
const FLOOR = floorUnitGrossEur(COST, SHIP, S)!

const line = (over: Partial<MarginLineInput>): MarginLineInput => ({
  unit_price: 29.99,
  quantity: 1,
  is_tax_inclusive: true,
  tax_rate: 0.22,
  floor_unit_gross: FLOOR,
  adjustments: [],
  ...over,
})

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100

describe("floorUnitGrossEur", () => {
  it("coincide con il prezzo minimo di pricing.ts, arrotondato per eccesso al centesimo", () => {
    const min = minimumGrossEur(COST, SHIP, S)!
    expect(FLOOR).toBeGreaterThanOrEqual(min)
    expect(FLOOR - min).toBeLessThan(0.01)
    expect(marginBreakdown(FLOOR, COST, SHIP, S).margin_eur).toBeGreaterThanOrEqual(S.min_margin_eur - 0.01)
    expect(marginBreakdown(FLOOR - 0.05, COST, SHIP, S).below_min_margin).toBe(true)
  })

  it("con aliquota 0 (reverse charge B2B) il pavimento è più basso", () => {
    expect(floorUnitGrossEur(COST, SHIP, S, 0)!).toBeLessThan(FLOOR)
  })

  it("null se le commissioni rendono impossibile qualsiasi margine", () => {
    expect(floorUnitGrossEur(COST, SHIP, { ...S, payment_fee_percent: 90 })).toBeNull()
  })
})

describe("capLineDiscount", () => {
  it("nessun limite se lo sconto lascia il margine", () => {
    const r = capLineDiscount(line({ adjustments: [{ id: "a", amount: 3, is_tax_inclusive: true }] }))
    expect(r.capped).toBe(false)
    expect(r.excess).toBe(0)
    expect(r.adjustments[0].capped_amount).toBe(3)
    expect(r.max_discount).toBeCloseTo(29.99 - FLOOR, 2)
    expect(marginCappedMetadata(r)).toBeNull()
  })

  it("promozione del 90%: lo sconto scende al massimo ammesso", () => {
    const r = capLineDiscount(line({ adjustments: [{ id: "a", amount: 26.99, is_tax_inclusive: true, code: "BF90" }] }))
    expect(r.capped).toBe(true)
    expect(r.adjustments[0].capped_amount).toBeCloseTo(29.99 - FLOOR, 2)
    expect(r.excess).toBeCloseTo(26.99 - (29.99 - FLOOR), 2)
    expect(29.99 - r.adjustments[0].capped_amount).toBeGreaterThanOrEqual(FLOOR - 0.001)
    expect(marginCappedMetadata(r)).toEqual({
      floor_unit: FLOOR,
      max_discount: r.max_discount,
      original_discount: 26.99,
      capped_discount: r.max_discount,
      codes: ["BF90"],
    })
  })

  it("listino saldi + promozione automatica + codice: riduzione proporzionale e idempotente", () => {
    const input = line({
      unit_price: 26.5, // prezzo del listino saldi
      quantity: 2,
      adjustments: [
        { id: "auto", amount: 5.3, is_tax_inclusive: true, code: "AUTO10" },
        { id: "code", amount: 10, is_tax_inclusive: true, code: "WELCOME" },
      ],
    })
    const r = capLineDiscount(input)
    const max = Math.round((26.5 - FLOOR) * 2 * 100) / 100
    expect(r.max_discount).toBeCloseTo(max, 2)
    expect(sum(r.adjustments.map((a) => a.capped_amount))).toBeLessThanOrEqual(max)
    expect(sum(r.adjustments.map((a) => a.capped_amount))).toBeGreaterThan(max - 0.03)
    // proporzionale: il codice più grande resta il più grande
    expect(r.adjustments[1].capped_amount).toBeGreaterThan(r.adjustments[0].capped_amount)

    const again = capLineDiscount({
      ...input,
      adjustments: r.adjustments.map((a) => ({ id: a.id, code: a.code, amount: a.capped_amount, is_tax_inclusive: true })),
    })
    expect(again.capped).toBe(false)
    expect(again.adjustments.map((a) => a.capped_amount)).toEqual(r.adjustments.map((a) => a.capped_amount))
  })

  it("prezzo saldi già sotto il pavimento: nessuno sconto ammesso, il prezzo non si tocca", () => {
    const r = capLineDiscount(line({ unit_price: FLOOR - 2, adjustments: [{ id: "a", amount: 1, is_tax_inclusive: true }] }))
    expect(r.price_below_floor).toBe(true)
    expect(r.max_discount).toBe(0)
    expect(r.adjustments[0].capped_amount).toBe(0)
  })

  it("buy-get 3x2 sulla stessa riga: il pezzo omaggio è limitato sull'intera riga", () => {
    const r = capLineDiscount(line({ quantity: 3, adjustments: [{ id: "bg", amount: 29.99, is_tax_inclusive: true, code: "3X2" }] }))
    const max = Math.round((29.99 - FLOOR) * 3 * 100) / 100
    expect(r.max_discount).toBeCloseTo(max, 2)
    expect(r.adjustments[0].capped_amount).toBeCloseTo(Math.min(29.99, max), 2)
    expect(29.99 * 3 - r.adjustments[0].capped_amount).toBeGreaterThanOrEqual(FLOOR * 3 - 0.001)
  })

  it("buy-get con articolo omaggio su un'altra riga: la riga omaggio scende al pavimento", () => {
    const r = capLineDiscount(line({ adjustments: [{ id: "bg", amount: 29.99, is_tax_inclusive: true }] }))
    expect(29.99 - r.adjustments[0].capped_amount).toBeCloseTo(FLOOR, 2)
  })

  it("modalità B2B a prezzi netti: pavimento e sconti nella base netta", () => {
    const net = Math.round((29.99 / 1.22) * 100) / 100
    const r = capLineDiscount(
      line({ unit_price: net, is_tax_inclusive: false, adjustments: [{ id: "a", amount: net * 0.9, is_tax_inclusive: false }] })
    )
    expect(r.floor_unit).toBeCloseTo(FLOOR / 1.22, 2)
    expect(net - r.adjustments[0].capped_amount).toBeGreaterThanOrEqual(r.floor_unit! - 0.001)
    expect((net - r.adjustments[0].capped_amount) * 1.22).toBeGreaterThanOrEqual(FLOOR - 0.02)
  })

  it("B2B in reverse charge (aliquota 0): pavimento più basso, più sconto ammesso", () => {
    const zero = floorUnitGrossEur(COST, SHIP, S, 0)
    const r = capLineDiscount(line({ tax_rate: 0, floor_unit_gross: zero, adjustments: [{ id: "a", amount: 26.99 }] }))
    expect(r.max_discount).toBeGreaterThan(29.99 - FLOOR)
  })

  it("rettifica IVA esclusa su riga IVA inclusa: convertita con l'aliquota", () => {
    const r = capLineDiscount(line({ adjustments: [{ id: "a", amount: 20, is_tax_inclusive: false }] }))
    expect(r.current_discount).toBeCloseTo(24.4, 2)
    expect(r.capped).toBe(true)
    expect(r.adjustments[0].capped_amount * 1.22).toBeLessThanOrEqual(r.max_discount + 0.001)
  })

  it("senza pavimento calcolabile nessuno sconto è ammesso", () => {
    const r = capLineDiscount(line({ floor_unit_gross: null, adjustments: [{ id: "a", amount: 1 }] }))
    expect(r.adjustments[0].capped_amount).toBe(0)
  })
})

describe("worstCaseUnitPrice", () => {
  const base = { type: "standard", target_type: "items", value_type: "percentage", value: 10 } as const
  it("percentuale e importo fisso", () => {
    expect(worstCaseUnitPrice(base, 29.99)).toEqual({ unit_price: 26.99, scenario: "percentage" })
    expect(worstCaseUnitPrice({ ...base, value_type: "fixed", value: 5 }, 29.99)?.unit_price).toBe(24.99)
    expect(worstCaseUnitPrice({ ...base, target_type: "order", value_type: "fixed", value: 50 }, 29.99)?.unit_price).toBe(0)
  })
  it("spedizione: nessun effetto sugli articoli", () => {
    expect(worstCaseUnitPrice({ ...base, target_type: "shipping_methods" }, 29.99)).toBeNull()
  })
  it("buy-get: 3x2 sullo stesso articolo e omaggio separato", () => {
    const bg = { type: "buyget", target_type: "items", value_type: "percentage", value: 100, buy_min_quantity: 2, apply_to_quantity: 1 } as const
    expect(worstCaseUnitPrice({ ...bg, in_buy_rules: true }, 30)).toEqual({ unit_price: 20, scenario: "buyget_same_line" })
    expect(worstCaseUnitPrice({ ...bg, in_buy_rules: false }, 30)).toEqual({ unit_price: 0, scenario: "buyget_free_item" })
  })
})

describe("matchesPromotionRules", () => {
  const facts: ProductFacts = {
    product_id: "prod_1",
    variant_id: "variant_1",
    category_ids: ["pcat_a"],
    collection_id: "pcol_1",
    type_id: null,
    tag_ids: [],
  }
  it("senza regole vale per tutti i prodotti", () => {
    expect(matchesPromotionRules([], facts)).toBe(true)
  })
  it("in / nin su prodotto e categoria", () => {
    expect(matchesPromotionRules([{ attribute: "items.product.id", operator: "in", values: ["prod_1"] }], facts)).toBe(true)
    expect(matchesPromotionRules([{ attribute: "items.product.categories.id", operator: "in", values: ["pcat_b"] }], facts)).toBe(false)
    expect(matchesPromotionRules([{ attribute: "items.product.collection_id", operator: "nin", values: ["pcol_1"] }], facts)).toBe(false)
  })
  it("attributo sconosciuto: considerato soddisfatto (prudenza)", () => {
    expect(matchesPromotionRules([{ attribute: "items.foo", operator: "eq", values: ["x"] }], facts)).toBe(true)
  })
})
