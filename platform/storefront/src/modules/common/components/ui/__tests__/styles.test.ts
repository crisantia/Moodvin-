import { describe, expect, it } from "vitest"
import { buttonStyles, capsLabelStyles, cx, iconButtonStyles, productGridStyles, productRowStyles, sectionTitleStyles } from "../styles"

const classes = (s: string) => s.split(" ")

describe("buttonStyles", () => {
  it("ink (predefinito): fondo inchiostro, angoli vivi, 48px, maiuscolo spaziato", () => {
    const c = classes(buttonStyles())
    expect(c).toEqual(expect.arrayContaining(["h-12", "bg-brand-ink", "text-white", "uppercase", "tracking-caps", "text-xs", "w-fit"]))
    expect(c.some((x) => x.startsWith("rounded"))).toBe(false)
  })

  it("inverse per le foto scure, outline con bordo sottile", () => {
    expect(classes(buttonStyles({ variant: "inverse" }))).toEqual(expect.arrayContaining(["bg-white", "text-brand-ink"]))
    expect(classes(buttonStyles({ variant: "outline" }))).toEqual(expect.arrayContaining(["border", "border-brand-line-strong"]))
  })

  it("fullWidth", () => {
    expect(classes(buttonStyles({ fullWidth: true }))).toContain("w-full")
    expect(classes(buttonStyles({ fullWidth: true }))).not.toContain("w-fit")
  })

  it("una sola variante di colore alla volta", () => {
    expect(classes(buttonStyles({ variant: "inverse" }))).not.toContain("bg-brand-ink")
  })

  it("anello di fuoco visibile", () => {
    expect(buttonStyles()).toContain("focus-visible:ring-brand-aqua")
  })
})

describe("stili condivisi", () => {
  it("pulsante a icona: area di tocco 44×44", () => {
    expect(classes(iconButtonStyles)).toEqual(expect.arrayContaining(["h-11", "w-11"]))
  })

  it("titoli ed etichette in maiuscoletto con i token di spaziatura", () => {
    expect(classes(sectionTitleStyles)).toEqual(expect.arrayContaining(["uppercase", "tracking-caps", "text-nav"]))
    expect(classes(capsLabelStyles)).toEqual(expect.arrayContaining(["uppercase", "tracking-caps", "text-caption"]))
  })
})

describe("griglie prodotti", () => {
  it("2 colonne sul telefono, 3 e 4 su schermi grandi", () => {
    expect(classes(productGridStyles())).toEqual(expect.arrayContaining(["grid-cols-2", "small:grid-cols-3", "medium:grid-cols-4", "gap-x-3"]))
  })

  it("bleed: a tutta larghezza sul telefono con gutter sottili", () => {
    const c = classes(productGridStyles({ bleed: true }))
    expect(c).toEqual(expect.arrayContaining(["-mx-6", "gap-x-0.5", "xsmall:mx-0"]))
    expect(c).not.toContain("gap-x-3")
  })

  it("fila: 2 colonne sul telefono, 4 da 1024px", () => {
    expect(classes(productRowStyles)).toEqual(expect.arrayContaining(["grid-cols-2", "small:grid-cols-4"]))
  })
})

describe("cx", () => {
  it("unisce senza scartare i token del tema (a differenza di tailwind-merge)", () => {
    expect(cx("text-nav", false, undefined, "text-brand-ink")).toBe("text-nav text-brand-ink")
  })
})
