import { bundleAppliesToCurrency, bundleStatus, isBundleLive, normalizeBundleItems, validateBundle } from "../bundle/rules"

const base = {
  title: "Ciotola + tappetino",
  discount_type: "percentage" as const,
  discount_value: 10,
  items: [
    { product_id: "p1", is_main: true },
    { product_id: "p2", quantity: 2 },
  ],
}

describe("validateBundle", () => {
  it("bundle valido", () => expect(validateBundle(base)).toEqual([]))
  it("serve un principale", () =>
    expect(validateBundle({ ...base, items: [{ product_id: "p1" }, { product_id: "p2" }] }).join()).toMatch(/principale/))
  it("da 1 a 4 abbinati", () => {
    expect(validateBundle({ ...base, items: [{ product_id: "p1", is_main: true }] }).join()).toMatch(/abbinati/)
    const many = [{ product_id: "m", is_main: true }, ...["a", "b", "c", "d", "e"].map((p) => ({ product_id: p }))]
    expect(validateBundle({ ...base, items: many }).join()).toMatch(/abbinati/)
  })
  it("articoli ripetuti e varianti", () => {
    expect(validateBundle({ ...base, items: [...base.items, { product_id: "p2", quantity: 1 }] }).join()).toMatch(/due volte/)
    expect(
      validateBundle({ ...base, items: [base.items[0], { product_id: "p2", variant_id: "v1" }, { product_id: "p2" }] }).join()
    ).toMatch(/variante/)
  })
  it("sconto e date", () => {
    expect(validateBundle({ ...base, discount_value: 0 }).join()).toMatch(/maggiore di zero/)
    expect(validateBundle({ ...base, discount_value: 95 }).join()).toMatch(/90%/)
    expect(validateBundle({ ...base, starts_at: "2026-12-10", ends_at: "2026-12-01" }).join()).toMatch(/fine/)
  })
})

describe("normalizeBundleItems", () => {
  it("principale per primo, posizioni consecutive, quantità minima 1", () => {
    const out = normalizeBundleItems([{ product_id: "b", quantity: 0 }, { product_id: "a", is_main: true }])
    expect(out.map((i) => [i.product_id, i.position, i.quantity])).toEqual([
      ["a", 0, 1],
      ["b", 1, 1],
    ])
  })
})

describe("isBundleLive / bundleStatus", () => {
  const now = new Date("2026-12-08T12:00:00Z")
  const b = { active: true, discount_type: "percentage" as const }
  it("acceso e senza date", () => expect(isBundleLive(b, now)).toBe(true))
  it("spento o cancellato", () => {
    expect(isBundleLive({ ...b, active: false }, now)).toBe(false)
    expect(isBundleLive({ ...b, deleted_at: now }, now)).toBe(false)
  })
  it("date: inizio incluso, fine esclusa", () => {
    expect(isBundleLive({ ...b, starts_at: "2026-12-09T00:00:00Z" }, now)).toBe(false)
    expect(isBundleLive({ ...b, ends_at: now }, now)).toBe(false)
    expect(bundleStatus({ ...b, starts_at: "2026-12-09T00:00:00Z" }, now)).toBe("scheduled")
    expect(bundleStatus({ ...b, ends_at: "2026-12-01T00:00:00Z" }, now)).toBe("expired")
    expect(bundleStatus({ ...b, active: false }, now)).toBe("inactive")
  })
  it("valuta: il fisso solo nella sua", () => {
    expect(bundleAppliesToCurrency({ discount_type: "fixed", currency_code: "eur" }, "usd")).toBe(false)
    expect(bundleAppliesToCurrency({ discount_type: "percentage", currency_code: "eur" }, "usd")).toBe(true)
  })
})
