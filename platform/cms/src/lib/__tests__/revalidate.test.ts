import { describe, expect, it, vi } from "vitest"
import { affectsPublishedContent, notifyStorefronts, parseRevalidateUrls } from "../revalidate"

describe("affectsPublishedContent", () => {
  it("pubblicazione o modifica di un contenuto pubblicato: sì", () => {
    expect(affectsPublishedContent({ _status: "published" }, { _status: "draft" })).toBe(true)
    expect(affectsPublishedContent({ _status: "published" }, { _status: "published" })).toBe(true)
  })
  it("ritiro (pubblicato → bozza): sì", () => {
    expect(affectsPublishedContent({ _status: "draft" }, { _status: "published" })).toBe(true)
  })
  it("bozza di un contenuto mai pubblicato: no", () => {
    expect(affectsPublishedContent({ _status: "draft" }, { _status: "draft" })).toBe(false)
    expect(affectsPublishedContent({ _status: "draft" })).toBe(false)
  })
  it("raccolte senza bozze (immagini): sempre", () => {
    expect(affectsPublishedContent({}, {})).toBe(true)
  })
})

describe("parseRevalidateUrls", () => {
  it("separa, pulisce e scarta valori non http", () => {
    expect(parseRevalidateUrls(" http://a/api/revalidate, ,ftp://x, https://b/api/revalidate")).toEqual([
      "http://a/api/revalidate",
      "https://b/api/revalidate",
    ])
    expect(parseRevalidateUrls(undefined)).toEqual([])
  })
})

describe("notifyStorefronts", () => {
  it("invia l'etichetta cms con il segreto a ogni storefront", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    const res = await notifyStorefronts(["http://a", "http://b"], "s3cret", fetchImpl)
    expect(res).toEqual([
      { url: "http://a", ok: true, status: 200 },
      { url: "http://b", ok: true, status: 200 },
    ])
    const [, init] = fetchImpl.mock.calls[0]
    expect(init.headers["x-revalidate-secret"]).toBe("s3cret")
    expect(JSON.parse(init.body)).toEqual({ tags: ["cms"] })
  })
  it("senza segreto o URL non invia nulla", async () => {
    const fetchImpl = vi.fn()
    expect(await notifyStorefronts(["http://a"], undefined, fetchImpl)).toEqual([])
    expect(await notifyStorefronts([], "x", fetchImpl)).toEqual([])
    expect(fetchImpl).not.toHaveBeenCalled()
  })
  it("uno storefront irraggiungibile non fa fallire gli altri e non lancia", async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce({ ok: false, status: 401 })
    const res = await notifyStorefronts(["http://a", "http://b"], "s", fetchImpl)
    expect(res).toEqual([
      { url: "http://a", ok: false, error: "ECONNREFUSED" },
      { url: "http://b", ok: false, status: 401 },
    ])
  })
})
