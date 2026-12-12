import { describe, expect, it } from "vitest"
import { imageUrl, isBlockVisible, pickForStore, resolveLink, visibleBlocks } from "../resolve"
import type { CmsBlock } from "../schema"

describe("pickForStore", () => {
  const all = { id: "all", stores: ["b2c", "b2b"], updatedAt: "2026-12-10T00:00:00Z" }
  const b2b = { id: "b2b", stores: ["b2b"], updatedAt: "2026-11-01T00:00:00Z" }

  it("il contenuto per un solo negozio prevale su quello per tutti", () => {
    expect(pickForStore([all, b2b], "b2b")?.id).toBe("b2b")
    expect(pickForStore([all, b2b], "b2c")?.id).toBe("all")
  })
  it("a parità di ambito vince il più recente", () => {
    const newer = { ...all, id: "newer", updatedAt: "2026-12-11T00:00:00Z" }
    expect(pickForStore([all, newer], "b2c")?.id).toBe("newer")
  })
  it("nessun contenuto per il negozio: null", () => {
    expect(pickForStore([b2b], "b2c")).toBeNull()
    expect(pickForStore([], "b2c")).toBeNull()
  })
})

describe("isBlockVisible", () => {
  const now = new Date("2026-11-28T12:00:00Z")
  it.each([
    [{}, true],
    [{ visibleFrom: "2026-11-27T00:00:00Z" }, true],
    [{ visibleFrom: "2026-11-29T00:00:00Z" }, false],
    [{ visibleUntil: "2026-11-28T12:00:00Z" }, false],
    [{ visibleFrom: "2026-11-27T00:00:00Z", visibleUntil: "2026-12-01T00:00:00Z" }, true],
    [{ visibleFrom: "non è una data" }, true],
  ])("%j → %s", (window, expected) => {
    expect(isBlockVisible(window, now)).toBe(expected)
  })

  it("visibleBlocks filtra solo quelli attivi", () => {
    const blocks = [
      { blockType: "richText", contentHtml: "<p>a</p>" },
      { blockType: "richText", contentHtml: "<p>b</p>", visibleUntil: "2026-01-01T00:00:00Z" },
    ] as CmsBlock[]
    expect(visibleBlocks(blocks, now)).toHaveLength(1)
  })
})

describe("resolveLink", () => {
  it.each([
    ["/store", { kind: "internal", href: "/store" }],
    ["https://esempio.it", { kind: "external", href: "https://esempio.it" }],
    ["//evil.com", null],
    ["javascript:alert(1)", null],
    ["http://insicuro.it", null],
    [null, null],
  ])("%s", (href, expected) => {
    expect(resolveLink(href)).toEqual(expected)
  })
})

describe("imageUrl", () => {
  it("misura richiesta, altrimenti l'originale", () => {
    const media = { url: "o.webp", sizes: { mobile: { url: "m.webp" } } }
    expect(imageUrl(media, "mobile")).toBe("m.webp")
    expect(imageUrl(media, "desktop")).toBe("o.webp")
    expect(imageUrl(null, "mobile")).toBeUndefined()
  })
})
