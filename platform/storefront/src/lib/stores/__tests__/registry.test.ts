import { describe, expect, it } from "vitest"
import { buildStoreRegistry, normalizeHost, resolveStore } from "../registry"

const devEnv = {
  NODE_ENV: "development",
  NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY: "pk_fallback",
}

describe("normalizeHost", () => {
  it("rende minuscolo e toglie www e spazi", () => {
    expect(normalizeHost("  WWW.Jullai.IT ")).toBe("jullai.it")
  })
})

describe("buildStoreRegistry", () => {
  it("in sviluppo usa la chiave di riserva e gli host predefiniti", () => {
    const stores = buildStoreRegistry(devEnv)

    expect(stores.map((s) => [s.id, s.hosts, s.publishableKey])).toEqual([
      ["b2c", ["localhost:8000"], "pk_fallback"],
      ["b2b", ["b2b.localhost:8000"], "pk_fallback"],
    ])
  })

  it("usa chiavi e host specifici del negozio", () => {
    const [b2c] = buildStoreRegistry({
      ...devEnv,
      STORE_B2C_HOSTS: "jullai.it, www.jullai.it",
      STORE_B2C_PUBLISHABLE_KEY: "pk_b2c",
    })

    // "www.jullai.it" e "jullai.it" sono lo stesso host: compare una volta sola
    expect(b2c.hosts).toEqual(["jullai.it"])
    expect(b2c.publishableKey).toBe("pk_b2c")
  })

  it("in produzione esclude i negozi senza chiave propria", () => {
    const stores = buildStoreRegistry({
      NODE_ENV: "production",
      NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY: "pk_fallback",
      STORE_B2C_PUBLISHABLE_KEY: "pk_b2c",
    })

    expect(stores.map((s) => s.id)).toEqual(["b2c"])
  })

  it("rifiuta una chiave che non è una publishable key", () => {
    expect(() =>
      buildStoreRegistry({ ...devEnv, STORE_B2C_PUBLISHABLE_KEY: "sk_secret" })
    ).toThrow("STORE_B2C_PUBLISHABLE_KEY")
  })

  it("rifiuta un host assegnato a due negozi", () => {
    expect(() =>
      buildStoreRegistry({ ...devEnv, STORE_B2B_HOSTS: "localhost:8000" })
    ).toThrow('"localhost:8000"')
  })
})

describe("resolveStore", () => {
  const stores = buildStoreRegistry(devEnv)

  it("trova il negozio dall'host, anche con maiuscole e www", () => {
    expect(resolveStore("B2B.localhost:8000", stores)?.id).toBe("b2b")
    expect(resolveStore("www.localhost:8000", stores)?.id).toBe("b2c")
  })

  it("non trova niente per host sconosciuti o assenti", () => {
    expect(resolveStore("altro.localhost:8000", stores)).toBeUndefined()
    expect(resolveStore(null, stores)).toBeUndefined()
  })
})
