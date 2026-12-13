import { describe, expect, it } from "vitest"
import { childCategories, hasChildCategories, topLevelCategories } from "../tree"

const categories = [
  { id: "a", name: "Animali", parent_category_id: null },
  { id: "a1", name: "Ciotole", parent_category_id: "a" },
  { id: "b", name: "Casa" },
  { id: "a2", name: "Guinzagli", parent_category_id: "a" },
  { id: "a1x", name: "Ciotole inox", parent_category_id: "a1" },
]

describe("albero categorie", () => {
  it("categorie principali nell'ordine ricevuto", () => {
    expect(topLevelCategories(categories).map((c) => c.id)).toEqual(["a", "b"])
  })

  it("figli diretti, non i nipoti", () => {
    expect(childCategories(categories, "a").map((c) => c.id)).toEqual(["a1", "a2"])
    expect(childCategories(categories, "a1").map((c) => c.id)).toEqual(["a1x"])
    expect(childCategories(categories, "b")).toEqual([])
  })

  it("sa se una categoria ha figli", () => {
    expect(hasChildCategories(categories, "a")).toBe(true)
    expect(hasChildCategories(categories, "b")).toBe(false)
  })

  it("lista vuota", () => {
    expect(topLevelCategories([])).toEqual([])
  })
})
