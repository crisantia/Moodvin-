import { checkBundleFloors } from "../bundle/floor-check"

describe("checkBundleFloors", () => {
  it("segnala l'articolo CJ che scende sotto il pavimento e lo sconto effettivo", () => {
    const r = checkBundleFloors(
      [
        { key: "0", unit_amount: 20, quantity: 1, floor_unit: 19 },
        { key: "1", unit_amount: 20, quantity: 1 },
      ],
      { type: "percentage", value: 20 }
    )
    expect(r.breach).toBe(true)
    expect(r.lines[0]).toMatchObject({ breach: true, discounted_unit: 16, max_discount: 1 })
    expect(r.lines[1].breach).toBe(false)
    expect(r.requested.discount).toBe(8)
    // Il carrello passa all'articolo non CJ la parte che quello CJ non regge.
    expect(r.effective.discount).toBe(8)
    expect(r.effective.lines[0].discount).toBe(1)
    expect(r.effective.lines[1].discount).toBe(7)
  })
  it("nessun avviso entro il pavimento", () => {
    const r = checkBundleFloors([{ key: "0", unit_amount: 20, quantity: 1, floor_unit: 10 }], { type: "fixed", value: 5 })
    expect(r.breach).toBe(false)
  })
  it("pavimento impossibile (null): qualsiasi sconto è un avviso", () => {
    const r = checkBundleFloors([{ key: "0", unit_amount: 20, quantity: 1, floor_unit: null }], { type: "fixed", value: 1 })
    expect(r.breach).toBe(true)
  })
})
