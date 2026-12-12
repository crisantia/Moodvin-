import { describe, expect, it } from "vitest"
import { categoryDocSchema, pageDocSchema, parseBlocks, parseDocs } from "../schema"

const media = { url: "http://s3/cms/a.webp", alt: "Cane", sizes: { mobile: { url: "http://s3/cms/a-800.webp" } } }

describe("parseBlocks", () => {
  it("tiene i blocchi validi e scarta quelli malformati o sconosciuti, con il motivo", () => {
    const { blocks, rejected } = parseBlocks([
      { blockType: "hero", image: media, title: "Saldi", cta: { label: "Scopri", href: "/store" } },
      { blockType: "hero", image: 12, title: "Senza immagine caricata" },
      { blockType: "sconosciuto" },
      { blockType: "uspBar", items: [{ icon: "truck", text: "Spedizione gratuita da 49 €" }] },
    ])
    expect(blocks.map((b) => b.blockType)).toEqual(["hero", "uspBar"])
    expect(rejected.map((r) => r.index)).toEqual([1, 2])
    expect(rejected[0].reason).toMatch(/image/)
  })

  it("valori facoltativi sbagliati diventano predefiniti invece di scartare il blocco", () => {
    const { blocks } = parseBlocks([
      { blockType: "hero", image: media, title: "Ok", align: "destra", theme: 3, mobileImage: 5, eyebrow: "" },
      { blockType: "uspBar", items: [{ icon: "razzo", text: "Novità" }] },
    ])
    expect(blocks[0]).toMatchObject({ align: "center", theme: "dark", mobileImage: null, eyebrow: null })
    expect(blocks[1]).toMatchObject({ items: [{ icon: "star", text: "Novità" }] })
  })

  it("non è una lista: nessun blocco", () => {
    expect(parseBlocks(null)).toEqual({ blocks: [], rejected: [] })
  })

  it("fila di banner: da 1 a 3", () => {
    const banner = { image: media, href: "/store" }
    expect(parseBlocks([{ blockType: "bannerRow", banners: [] }]).blocks).toHaveLength(0)
    expect(parseBlocks([{ blockType: "bannerRow", banners: [banner, banner, banner, banner] }]).blocks).toHaveLength(0)
    expect(parseBlocks([{ blockType: "bannerRow", banners: [banner] }]).blocks).toHaveLength(1)
  })
})

describe("parseDocs", () => {
  it("documenti di pagina e categoria; id numerico normalizzato a stringa", () => {
    const pages = parseDocs(pageDocSchema, {
      docs: [{ id: 3, slug: "home", stores: ["b2c"], layout: [], updatedAt: "2026-12-01T00:00:00Z" }, { nope: true }],
    })
    expect(pages).toEqual([expect.objectContaining({ id: "3", slug: "home", stores: ["b2c"] })])
    expect(parseDocs(categoryDocSchema, { docs: [{ id: "a", categoryHandle: "cani", stores: ["b2b"] }] })).toHaveLength(1)
    expect(parseDocs(pageDocSchema, { errors: [] })).toEqual([])
  })
})
