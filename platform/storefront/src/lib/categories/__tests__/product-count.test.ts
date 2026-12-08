import { describe, expect, it } from "vitest"
import { productCountWithDescendants } from "../product-count"

const categories = [
  { id: "animali", parent_category_id: null, products: [] },
  { id: "ciotole", parent_category_id: "animali", products: [{ id: "p1" }] },
  { id: "cani", parent_category_id: "animali", products: [{ id: "p1" }, { id: "p2" }] },
  { id: "giochi", parent_category_id: "cani", products: [{ id: "p3" }] },
  { id: "uomo", parent_category_id: null, products: null },
]

describe("productCountWithDescendants", () => {
  it("somma le sottocategorie a ogni livello, senza contare due volte lo stesso prodotto", () => {
    expect(productCountWithDescendants("animali", categories)).toBe(3)
    expect(productCountWithDescendants("cani", categories)).toBe(3)
    expect(productCountWithDescendants("ciotole", categories)).toBe(1)
  })
  it("categorie vuote o sconosciute contano zero", () => {
    expect(productCountWithDescendants("uomo", categories)).toBe(0)
    expect(productCountWithDescendants("nessuna", categories)).toBe(0)
  })
  it("non si blocca su dati con cicli", () => {
    expect(productCountWithDescendants("a", [
      { id: "a", parent_category_id: "b", products: [{ id: "x" }] },
      { id: "b", parent_category_id: "a", products: [] },
    ])).toBe(1)
  })
})
