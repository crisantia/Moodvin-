import { describe, expect, it, vi } from "vitest"
import { handleExists, isValidHandleFormat } from "../medusa"

const config = { url: "http://medusa:9000/", publishableKey: "pk_test" }
const ok = (body: unknown) => vi.fn().mockResolvedValue({ ok: true, json: async () => body })

describe("isValidHandleFormat", () => {
  it.each([
    ["cani", "category", true],
    ["cani-e-gatti", "category", true],
    ["cani/cuccioli", "category", true],
    ["cani/cuccioli", "product", false],
    ["Cani", "category", false],
    ["cani--gatti", "category", false],
    ["-cani", "collection", false],
    ["", "product", false],
  ] as const)("%s (%s) → %s", (handle, kind, expected) => {
    expect(isValidHandleFormat(handle, kind)).toBe(expected)
  })
})

describe("handleExists", () => {
  it("cerca nella Store API con la publishable key", async () => {
    const fetchImpl = ok({ product_categories: [{ id: "pcat_1" }] })
    expect(await handleExists("category", "cani", config, fetchImpl)).toBe(true)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe("http://medusa:9000/store/product-categories?handle=cani&fields=id&limit=1")
    expect(init.headers["x-publishable-api-key"]).toBe("pk_test")
  })
  it("lista vuota: non esiste", async () => {
    expect(await handleExists("collection", "estate", config, ok({ collections: [] }))).toBe(false)
  })
  it("Medusa non configurato, errore o risposta strana: null (non blocca il redattore)", async () => {
    expect(await handleExists("product", "x", {}, ok({}))).toBeNull()
    expect(await handleExists("product", "x", config, vi.fn().mockRejectedValue(new Error("down")))).toBeNull()
    expect(await handleExists("product", "x", config, vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }))).toBeNull()
    expect(await handleExists("product", "x", config, ok({ products: "?" }))).toBeNull()
  })
})
