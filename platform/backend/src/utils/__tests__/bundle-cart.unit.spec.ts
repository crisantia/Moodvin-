import { lineRoom, planBundleAdjustments, taxRateOf, type BundleForCart, type CartItemLike } from "../bundle/cart"

const bundle: BundleForCart = {
  id: "bndl_1",
  title: "Set",
  active: true,
  discount_type: "percentage",
  discount_value: 10,
  currency_code: "eur",
  items: [
    { id: "bi_main", product_id: "p1", variant_id: "v1", quantity: 1 },
    { id: "bi_comp", product_id: "p2", variant_id: null, quantity: 2 },
  ],
}

const line = (id: string, item: string, variant: string, product: string, qty: number, price: number, extra: Partial<CartItemLike> = {}): CartItemLike => ({
  id,
  variant_id: variant,
  product_id: product,
  quantity: qty,
  unit_price: price,
  is_tax_inclusive: true,
  tax_rate: 0.22,
  metadata: { bundle_id: "bndl_1", bundle_group_id: "g1", bundle_item_id: item },
  adjustments: [],
  ...extra,
})

const plan = (items: CartItemLike[], opts: Partial<Parameters<typeof planBundleAdjustments>[0]> = {}) =>
  planBundleAdjustments({
    items,
    bundles: new Map([["bndl_1", bundle]]),
    currency_code: "eur",
    enabled: true,
    floors: new Map(),
    ...opts,
  })

describe("planBundleAdjustments", () => {
  it("bundle completo: rettifiche con codice nullo, somma esatta", () => {
    const p = plan([line("li1", "bi_main", "v1", "p1", 1, 30), line("li2", "bi_comp", "v9", "p2", 2, 10)])
    expect(p.to_create.map((c) => [c.item_id, c.amount])).toEqual([
      ["li1", 3],
      ["li2", 2],
    ])
    expect(p.to_create.every((c) => c.code === null && c.is_tax_inclusive && c.provider_id === "bundle")).toBe(true)
    expect(p.groups[0]).toMatchObject({ sets: 1, discount: 5, reason: null })
  })

  it("riga tolta o quantità sotto quella del bundle → sconto rimosso", () => {
    const existing = [{ id: "adj1", code: null, amount: 3, is_tax_inclusive: true, provider_id: "bundle", metadata: { bundle_group_id: "g1", bundle_sets: 1 } }]
    const removed = plan([line("li1", "bi_main", "v1", "p1", 1, 30, { adjustments: existing })])
    expect(removed.to_remove).toEqual(["adj1"])
    expect(removed.to_create).toEqual([])
    expect(removed.groups[0].reason).toBe("incomplete")

    const lower = plan([line("li1", "bi_main", "v1", "p1", 1, 30, { adjustments: existing }), line("li2", "bi_comp", "v9", "p2", 1, 10)])
    expect(lower.to_remove).toEqual(["adj1"])
  })

  it("idempotente: rettifiche già corrette → nessuna scrittura", () => {
    const adj = (id: string, amount: number) => [{ id, code: null, amount, is_tax_inclusive: true, provider_id: "bundle", metadata: { bundle_group_id: "g1", bundle_sets: 1 } }]
    const p = plan([line("li1", "bi_main", "v1", "p1", 1, 30, { adjustments: adj("a1", 3) }), line("li2", "bi_comp", "v9", "p2", 2, 10, { adjustments: adj("a2", 2) })])
    expect(p.unchanged).toBe(true)
  })

  it("le rettifiche delle promozioni (con codice) non si toccano e riducono lo spazio", () => {
    const promo = [{ id: "pr1", code: "WELCOME", amount: 29, is_tax_inclusive: true }]
    const p = plan([line("li1", "bi_main", "v1", "p1", 1, 30, { adjustments: promo }), line("li2", "bi_comp", "v9", "p2", 2, 10)])
    expect(p.to_remove).toEqual([])
    // li1 regge solo 1 € (30 − 29): il resto dello sconto va su li2.
    expect(p.to_create.find((c) => c.item_id === "li1")!.amount).toBe(1)
    expect(p.to_create.find((c) => c.item_id === "li2")!.amount).toBe(4)
  })

  it("quantità doppie → due set", () => {
    const p = plan([line("li1", "bi_main", "v1", "p1", 2, 30), line("li2", "bi_comp", "v9", "p2", 5, 10)])
    expect(p.groups[0].sets).toBe(2)
    expect(p.to_create.find((c) => c.item_id === "li1")!.amount).toBe(6)
    // Due set = 4 pezzi dei 5: sconto su 40 €.
    expect(p.to_create.find((c) => c.item_id === "li2")!.amount).toBe(4)
  })

  it("variante diversa da quella fissata → gruppo incompleto", () => {
    const p = plan([line("li1", "bi_main", "vX", "p1", 1, 30), line("li2", "bi_comp", "v9", "p2", 2, 10)])
    expect(p.groups[0].reason).toBe("incomplete")
  })

  it("interruttore spento, bundle spento o mancante → nessuno sconto", () => {
    const items = [line("li1", "bi_main", "v1", "p1", 1, 30), line("li2", "bi_comp", "v9", "p2", 2, 10)]
    expect(plan(items, { enabled: false }).groups[0].reason).toBe("disabled")
    expect(plan(items, { bundles: new Map([["bndl_1", { ...bundle, active: false }]]) }).groups[0].reason).toBe("bundle_inactive")
    expect(plan(items, { bundles: new Map() }).groups[0].reason).toBe("bundle_missing")
  })

  it("pavimento CJ: lo sconto non scende sotto il prezzo minimo", () => {
    const p = plan([line("li1", "bi_main", "v1", "p1", 1, 30), line("li2", "bi_comp", "v9", "p2", 2, 10)], {
      floors: new Map([
        ["v1", 29.5],
        ["v9", 10],
      ]),
    })
    expect(p.to_create.map((c) => [c.item_id, c.amount])).toEqual([["li1", 0.5]])
    expect(p.groups[0].capped).toBe(true)
  })

  it("pavimento CJ in un'altra valuta → nessuno sconto sul prodotto CJ", () => {
    const usd = { ...bundle, discount_type: "percentage" as const }
    const p = plan([line("li1", "bi_main", "v1", "p1", 1, 30), line("li2", "bi_comp", "v9", "p2", 2, 10)], {
      currency_code: "usd",
      bundles: new Map([["bndl_1", usd]]),
      floors: new Map([["v1", 1]]),
    })
    expect(p.to_create.map((c) => c.item_id)).toEqual(["li2"])
  })
})

describe("lineRoom / taxRateOf", () => {
  it("riga netta: pavimento lordo convertito", () => {
    const room = lineRoom(
      { id: "x", variant_id: "v", quantity: 1, unit_price: 10, is_tax_inclusive: false, tax_rate: 0.22, adjustments: [] },
      new Map([["v", 12.2]]),
      "eur"
    )
    expect(room).toBe(0)
  })
  it("aliquota dalle tax line", () => expect(taxRateOf([{ rate: 22 }])).toBeCloseTo(0.22))
})
