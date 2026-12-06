import { describe, expect, it } from "vitest"
import { checkoutEntry, requiresLoginToCheckout } from "../access"

describe("requiresLoginToCheckout", () => {
  it("solo il negozio aziende richiede il login", () => {
    expect(requiresLoginToCheckout("b2b")).toBe(true)
    expect(requiresLoginToCheckout("b2c")).toBe(false)
  })
})

describe("checkoutEntry", () => {
  const checkoutPath = "/checkout?step=delivery"

  it("privati: alla cassa anche come ospite", () => {
    expect(checkoutEntry({ storeId: "b2c", loggedIn: false, checkoutPath })).toEqual({ href: checkoutPath, needsLogin: false })
  })
  it("aziende: senza login si passa dall'account", () => {
    expect(checkoutEntry({ storeId: "b2b", loggedIn: false, checkoutPath })).toEqual({ href: "/account", needsLogin: true })
  })
  it("con il login si va sempre alla cassa", () => {
    expect(checkoutEntry({ storeId: "b2b", loggedIn: true, checkoutPath })).toEqual({ href: checkoutPath, needsLogin: false })
  })
})
