import { describe, expect, it } from "vitest"
import {
  findVariant,
  initialSelection,
  isColorOption,
  maxQuantity,
  missingOptions,
  selectableOptions,
  selectValue,
  stockStatus,
  swatchColor,
  valueState,
  variantValue,
} from "../variant-selection"

const COLOR = "opt_color"
const MEMORY = "opt_memory"

const options = selectableOptions([
  { id: COLOR, title: "Color", values: [{ value: "Red" }, { value: "Purple" }] },
  { id: MEMORY, title: "Memory", values: [{ value: "256 GB" }, { value: "512 GB" }] },
])

// Ordine delle opzioni invertito rispetto al prodotto, come arriva da Medusa.
const variant = (id: string, memory: string, color: string, stock = 10, extra = {}) => ({
  id,
  manage_inventory: true,
  allow_backorder: false,
  inventory_quantity: stock,
  options: [
    { option_id: MEMORY, value: memory },
    { option_id: COLOR, value: color },
  ],
  ...extra,
})

const variants = [
  variant("purple-256", "256 GB", "Purple"),
  variant("red-256", "256 GB", "Red", 0),
  variant("red-512", "512 GB", "Red", 3),
]

describe("selectableOptions", () => {
  it("toglie il segnaposto di Medusa, i duplicati e le opzioni vuote", () => {
    expect(
      selectableOptions([
        { id: "d", title: "Default option", values: [{ value: "Default option value" }] },
        { id: "s", title: "Size", values: [{ value: "M" }, { value: "M" }, { value: "" }] },
        { id: "e", title: "Empty", values: [] },
      ])
    ).toEqual([{ id: "s", title: "Size", values: ["M"] }])
  })
  it("con le varianti tiene solo i valori acquistabili", () => {
    const only256 = [variant("a", "256 GB", "Red"), variant("b", "256 GB", "Purple")]
    const result = selectableOptions(
      [
        { id: COLOR, title: "Color", values: [{ value: "Red" }, { value: "Purple" }] },
        { id: MEMORY, title: "Memory", values: [{ value: "256 GB" }, { value: "512 GB" }] },
      ],
      only256
    )
    expect(result.map((o) => o.values)).toEqual([["Red", "Purple"], ["256 GB"]])
  })
})

describe("variantValue", () => {
  it("allinea i valori per id opzione, non per posizione", () => {
    expect(variantValue(variants[0], COLOR)).toBe("Purple")
    expect(variantValue(variants[0], MEMORY)).toBe("256 GB")
  })
})

describe("findVariant", () => {
  it("trova la variante solo quando tutte le opzioni sono scelte", () => {
    expect(findVariant(variants, options, { [COLOR]: "Red" })).toBeUndefined()
    expect(findVariant(variants, options, { [COLOR]: "Red", [MEMORY]: "512 GB" })?.id).toBe("red-512")
    expect(findVariant(variants, options, { [COLOR]: "Purple", [MEMORY]: "512 GB" })).toBeUndefined()
  })
})

describe("missingOptions", () => {
  it("elenca le opzioni ancora da scegliere nell'ordine del prodotto", () => {
    expect(missingOptions(options, { [MEMORY]: "256 GB" }).map((o) => o.title)).toEqual(["Color"])
  })
})

describe("stockStatus e maxQuantity", () => {
  it("distingue disponibile, ultimi pezzi ed esaurito", () => {
    expect(stockStatus(variants[0])).toEqual({ kind: "in_stock" })
    expect(stockStatus(variants[2])).toEqual({ kind: "low", count: 3 })
    expect(stockStatus(variants[1])).toEqual({ kind: "out" })
    expect(stockStatus(undefined)).toEqual({ kind: "out" })
  })
  it("senza gestione giacenze o con preordine è sempre disponibile", () => {
    expect(stockStatus(variant("x", "a", "b", 0, { manage_inventory: false }))).toEqual({ kind: "in_stock" })
    expect(stockStatus(variant("x", "a", "b", 0, { allow_backorder: true }))).toEqual({ kind: "in_stock" })
  })
  it("limita la quantità alle giacenze e al limite generale", () => {
    expect(maxQuantity(variants[2], 1000)).toBe(3)
    expect(maxQuantity(variant("x", "a", "b", 0, { manage_inventory: false }), 1000)).toBe(1000)
    expect(maxQuantity(undefined, 1000)).toBe(0)
  })
})

describe("valueState", () => {
  it("disattiva le combinazioni che non esistono", () => {
    expect(valueState(variants, { [COLOR]: "Purple" }, MEMORY, "512 GB")).toBe("unavailable")
  })
  it("segnala le combinazioni esaurite", () => {
    expect(valueState(variants, { [MEMORY]: "256 GB" }, COLOR, "Red")).toBe("out_of_stock")
  })
  it("un valore è disponibile se almeno una variante lo è", () => {
    expect(valueState(variants, {}, COLOR, "Red")).toBe("available")
    expect(valueState(variants, { [COLOR]: "Red" }, COLOR, "Purple")).toBe("available")
  })
})

describe("initialSelection", () => {
  it("parte dalla variante nell'URL", () => {
    expect(initialSelection(variants, options, "red-512")).toEqual({ [COLOR]: "Red", [MEMORY]: "512 GB" })
  })
  it("altrimenti sceglie solo le opzioni con un unico valore", () => {
    const single = selectableOptions([
      { id: COLOR, title: "Color", values: [{ value: "Red" }, { value: "Purple" }] },
      { id: MEMORY, title: "Memory", values: [{ value: "256 GB" }] },
    ])
    expect(initialSelection(variants, single, "missing")).toEqual({ [MEMORY]: "256 GB" })
  })
})

describe("selectValue", () => {
  it("aggiunge il valore se la combinazione esiste", () => {
    expect(selectValue(variants, { [COLOR]: "Red" }, MEMORY, "512 GB")).toEqual({ [COLOR]: "Red", [MEMORY]: "512 GB" })
  })
  it("scarta le scelte incompatibili invece di lasciare una combinazione impossibile", () => {
    expect(selectValue(variants, { [COLOR]: "Red", [MEMORY]: "512 GB" }, COLOR, "Purple")).toEqual({ [COLOR]: "Purple" })
  })
})

describe("colori", () => {
  it("riconosce l'opzione colore nelle lingue del negozio", () => {
    expect(["Color", "Colour", "Colore", "Farbe", "Couleur"].every(isColorOption)).toBe(true)
    expect(isColorOption("Memory")).toBe(false)
  })
  it("dà un pallino ai colori noti", () => {
    expect(swatchColor(" Purple ")).toBe("#7C3AED")
    expect(swatchColor("Nero")).toBe("#111111")
    expect(swatchColor("Midnight")).toBeUndefined()
  })
})
