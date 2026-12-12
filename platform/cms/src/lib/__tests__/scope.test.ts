import { describe, expect, it } from "vitest"
import { validateHref } from "../../fields/link"
import { sameStoreSet, validateWindow } from "../scope"
import { mediaStorageReady, publicFileUrl } from "../storage"

describe("sameStoreSet", () => {
  it("stessi negozi in qualsiasi ordine", () => {
    expect(sameStoreSet(["b2c", "b2b"], ["b2b", "b2c"])).toBe(true)
    expect(sameStoreSet(["b2c"], ["b2c", "b2b"])).toBe(false)
    expect(sameStoreSet([], [])).toBe(true)
  })
})

describe("validateWindow", () => {
  it("fine dopo l'inizio, oppure una delle due vuota", () => {
    expect(validateWindow("2026-11-27T00:00:00Z", "2026-11-30T23:59:00Z")).toBe(true)
    expect(validateWindow("2026-11-30T00:00:00Z", "2026-11-27T00:00:00Z")).toMatch(/dopo/)
    expect(validateWindow(null, "2026-11-27T00:00:00Z")).toBe(true)
  })
})

describe("validateHref", () => {
  it.each(["/store", "/categories/cani?x=1", "https://esempio.it/a", "", null])("%s valido", (v) => {
    expect(validateHref(v)).toBe(true)
  })
  it.each(["//evil.com", "http://insicuro.it", "javascript:alert(1)", "categorie", "/con spazio"])("%s rifiutato", (v) => {
    expect(validateHref(v)).not.toBe(true)
  })
})

describe("publicFileUrl", () => {
  it("compone base, prefisso e nome file codificato", () => {
    expect(publicFileUrl("http://localhost:8333/medusa/", "cms", "hero estate.webp")).toBe(
      "http://localhost:8333/medusa/cms/hero%20estate.webp"
    )
    expect(publicFileUrl("https://cdn.it", undefined, "a.webp")).toBe("https://cdn.it/a.webp")
  })
  it("senza URL pubblico: errore chiaro", () => {
    expect(() => publicFileUrl(undefined, "cms", "a.webp")).toThrow(/S3_FILE_URL/)
  })
})

describe("mediaStorageReady", () => {
  it("in produzione serve S3, in sviluppo basta il disco", () => {
    expect(mediaStorageReady({ NODE_ENV: "production" })).toBe(false)
    expect(mediaStorageReady({ NODE_ENV: "production", S3_BUCKET: "zampilo" })).toBe(true)
    expect(mediaStorageReady({ NODE_ENV: "development" })).toBe(true)
  })
})
