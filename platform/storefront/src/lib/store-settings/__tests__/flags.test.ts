import { describe, expect, it } from "vitest"
import { DEFAULT_PUBLIC_STORE_FLAGS, normalizePublicStoreFlags } from "../flags"

describe("normalizePublicStoreFlags", () => {
  it("risposta mancante o sbagliata: predefiniti", () => {
    expect(normalizePublicStoreFlags(undefined)).toEqual(DEFAULT_PUBLIC_STORE_FLAGS)
    expect(normalizePublicStoreFlags({ offer_badges: "no" })).toEqual(DEFAULT_PUBLIC_STORE_FLAGS)
  })
  it("tiene i valori booleani e scarta le chiavi sconosciute", () => {
    const flags = normalizePublicStoreFlags({ offer_badges: false, margin_protection: false })
    expect(flags).toEqual({ ...DEFAULT_PUBLIC_STORE_FLAGS, offer_badges: false })
    expect(flags).not.toHaveProperty("margin_protection")
  })
})
