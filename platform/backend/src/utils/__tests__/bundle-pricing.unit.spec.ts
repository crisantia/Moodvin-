import { allocateCents, computeBundlePricing, projectBundlePricing, requestedDiscountCents, toCents } from "../bundle/pricing"

const sumCents = (xs: number[]) => xs.reduce((s, x) => s + toCents(x), 0)

describe("allocateCents", () => {
  it("ripartisce in proporzione e la somma è esatta", () => {
    const out = allocateCents(100, [1, 1, 1], [1000, 1000, 1000])
    expect(out.reduce((s, v) => s + v, 0)).toBe(100)
    expect(out).toEqual([34, 33, 33])
  })

  it("rispetta i tetti e ridistribuisce il resto", () => {
    const out = allocateCents(1000, [5000, 5000], [100, 5000])
    expect(out).toEqual([100, 900])
  })

  it("non supera la somma dei tetti", () => {
    const out = allocateCents(1000, [5000, 5000], [100, 200])
    expect(out).toEqual([100, 200])
  })

  it("zero da ripartire o pesi nulli", () => {
    expect(allocateCents(0, [1, 2], [10, 10])).toEqual([0, 0])
    expect(allocateCents(10, [0, 0], [10, 10]).reduce((s, v) => s + v, 0)).toBe(10)
  })
})

describe("requestedDiscountCents", () => {
  it("percentuale arrotondata al centesimo", () => {
    expect(requestedDiscountCents({ type: "percentage", value: 10 }, 3333)).toBe(333)
  })
  it("fisso per set, mai oltre il subtotale", () => {
    expect(requestedDiscountCents({ type: "fixed", value: 5 }, 10000, 2)).toBe(1000)
    expect(requestedDiscountCents({ type: "fixed", value: 500 }, 10000, 1)).toBe(10000)
  })
  it("valori non validi → nessuno sconto", () => {
    expect(requestedDiscountCents({ type: "percentage", value: -5 }, 1000)).toBe(0)
    expect(requestedDiscountCents({ type: "fixed", value: Number.NaN }, 1000)).toBe(0)
  })
})

describe("computeBundlePricing", () => {
  it("totale, risparmio e righe con centesimi esatti", () => {
    const p = computeBundlePricing(
      [
        { key: "a", unit_amount: 19.99, quantity: 1 },
        { key: "b", unit_amount: 9.99, quantity: 2 },
        { key: "c", unit_amount: 4.99, quantity: 1 },
      ],
      { type: "percentage", value: 15 }
    )
    expect(p.subtotal).toBe(44.96)
    expect(p.discount).toBe(6.74)
    expect(p.total).toBe(38.22)
    expect(sumCents(p.lines.map((l) => l.discount))).toBe(674)
    expect(sumCents(p.lines.map((l) => l.total))).toBe(toCents(p.total))
    expect(p.capped).toBe(false)
  })

  it("tetto di una riga (pavimento CJ): il resto passa alle altre", () => {
    const p = computeBundlePricing(
      [
        { key: "cj", unit_amount: 20, quantity: 1, max_discount: 1 },
        { key: "x", unit_amount: 20, quantity: 1 },
      ],
      { type: "fixed", value: 6 }
    )
    expect(p.lines.find((l) => l.key === "cj")!.discount).toBe(1)
    expect(p.lines.find((l) => l.key === "x")!.discount).toBe(5)
    expect(p.lines.find((l) => l.key === "cj")!.capped).toBe(true)
    expect(p.capped).toBe(false)
  })

  it("risparmio ridotto se nessuna riga ha spazio", () => {
    const p = computeBundlePricing(
      [
        { key: "a", unit_amount: 10, quantity: 1, max_discount: 0.5 },
        { key: "b", unit_amount: 10, quantity: 1, max_discount: 0 },
      ],
      { type: "percentage", value: 20 }
    )
    expect(p.requested_discount).toBe(4)
    expect(p.discount).toBe(0.5)
    expect(p.capped).toBe(true)
  })

  it("sconto fisso moltiplicato per i set", () => {
    const p = computeBundlePricing(
      [
        { key: "a", unit_amount: 10, quantity: 2 },
        { key: "b", unit_amount: 5, quantity: 2 },
      ],
      { type: "fixed", value: 3 },
      2
    )
    expect(p.discount).toBe(6)
    expect(p.total).toBe(24)
  })
})

describe("projectBundlePricing", () => {
  it("dal lordo al netto con l'aliquota di ogni riga, somme coerenti", () => {
    const gross = computeBundlePricing(
      [
        { key: "a", unit_amount: 12.2, quantity: 1 },
        { key: "b", unit_amount: 10.4, quantity: 1 },
      ],
      { type: "percentage", value: 10 }
    )
    const net = projectBundlePricing(gross, { a: 10, b: 10 })
    expect(net.subtotal).toBe(20)
    expect(net.lines[0].discount).toBe(1)
    expect(net.lines[1].discount).toBe(1)
    expect(net.discount).toBe(2)
    expect(net.total).toBe(18)
  })
})
