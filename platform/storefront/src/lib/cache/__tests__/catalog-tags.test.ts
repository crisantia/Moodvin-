import { describe, expect, it } from "vitest"
import { CATALOG_REVALIDATE_SECONDS, cacheOptionsFor, parseRevalidateTags } from "../catalog-tags"

describe("cacheOptionsFor", () => {
  it("catalogo: etichetta per visitatore + globale + scadenza", () => {
    expect(cacheOptionsFor("categories", "abc")).toEqual({
      tags: ["categories-abc", "catalog:categories"],
      revalidate: CATALOG_REVALIDATE_SECONDS,
    })
  })
  it("catalogo anche senza cookie: sempre etichetta globale e scadenza", () => {
    expect(cacheOptionsFor("products", null)).toEqual({ tags: ["catalog:products"], revalidate: CATALOG_REVALIDATE_SECONDS })
  })
  it("impostazioni negozio: globali e svuotate dal backend come il catalogo", () => {
    expect(cacheOptionsFor("store-settings", null)).toEqual({
      tags: ["catalog:store-settings"],
      revalidate: CATALOG_REVALIDATE_SECONDS,
    })
  })
  it("dati personali (carrello, ordini): solo l'etichetta del visitatore", () => {
    expect(cacheOptionsFor("carts", "abc")).toEqual({ tags: ["carts-abc"] })
    expect(cacheOptionsFor("carts", "")).toEqual({})
  })
})

describe("parseRevalidateTags", () => {
  it("accetta solo etichette del catalogo, senza doppioni", () => {
    expect(parseRevalidateTags({ tags: ["categories", "carts", "categories", 3, "products"] })).toEqual(["categories", "products"])
    expect(parseRevalidateTags({ tags: ["store-settings", "bogus"] })).toEqual(["store-settings"])
    // Inviata dal backend quando l'Admin salva le impostazioni Stripe.
    expect(parseRevalidateTags({ tags: ["payment-config"] })).toEqual(["payment-config"])
    expect(parseRevalidateTags({})).toEqual([])
    expect(parseRevalidateTags(null)).toEqual([])
  })
})

describe("etichetta dei contenuti CMS", () => {
  it("il CMS può svuotare la cache dei contenuti", () => {
    expect(parseRevalidateTags({ tags: ["cms"] })).toEqual(["cms"])
    expect(cacheOptionsFor("cms", null)).toEqual({ tags: ["catalog:cms"], revalidate: 300 })
  })
})
