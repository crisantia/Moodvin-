import { describe, expect, it } from "vitest"
import {
  buildCategorySuggestions,
  storeCategoryFilterHref,
} from "../category-suggestions"

const laptops = { id: "pcat_1", name: "Laptops", handle: "laptops", product_count: 3 }

describe("buildCategorySuggestions", () => {
  it("mette prima le categorie trovate per nome, con link alla pagina della categoria", () => {
    expect(buildCategorySuggestions([laptops], [], 4)).toEqual([
      { key: "category-pcat_1", name: "Laptops", href: "/categories/laptops", count: 3, source: "category" },
    ])
  })

  it("aggiunge le categorie dei prodotti trovati, ordinate per numero di prodotti", () => {
    const result = buildCategorySuggestions(
      [],
      [["Accessories"], ["Accessories", "Audio"], ["Audio"], ["Accessories"]],
      4
    )
    expect(result.map((s) => [s.name, s.count, s.source])).toEqual([
      ["Accessories", 3, "products"],
      ["Audio", 2, "products"],
    ])
    expect(result[0].href).toBe(storeCategoryFilterHref("Accessories"))
  })

  it("non duplica una categoria presente in entrambe le fonti (senza badare alle maiuscole)", () => {
    const result = buildCategorySuggestions([laptops], [["laptops"], ["Monitors"]], 4)
    expect(result.map((s) => s.name)).toEqual(["Laptops", "Monitors"])
  })

  it("rispetta il massimo e ignora valori non validi", () => {
    const result = buildCategorySuggestions(
      [{ id: "x", name: " ", handle: "x" }, laptops],
      [null, "Accessories", [42, "Audio", ""], ["Phones"]],
      2
    )
    expect(result.map((s) => s.name)).toEqual(["Laptops", "Audio"])
  })
})

describe("storeCategoryFilterHref", () => {
  it("costruisce il filtro della pagina prodotti", () => {
    expect(storeCategoryFilterHref("Accessories")).toBe(
      "/store?product%5BrefinementList%5D%5Bcategory%5D%5B0%5D=Accessories"
    )
  })
})
