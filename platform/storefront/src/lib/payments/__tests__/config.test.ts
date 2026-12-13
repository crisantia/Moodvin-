import { describe, expect, it } from "vitest"
import {
  configuredBadgesFrom,
  filterAvailableProviderIds,
  isStripeAvailable,
  parsePaymentConfig,
  type PaymentConfig,
  resolveStripePublishableKey,
} from "../config"
import { resolvePaymentBadges } from "../methods"

// Chiavi finte unite a runtime: nessuna stringa nel formato di una chiave Stripe (secret scanning di GitHub).
const fakeKey = (prefix: string, body: string) => [prefix, body].join("_")

const PK_ADMIN = fakeKey("pk_test", "51FakeAdminPublishable000000001")
const PK_ENV = fakeKey("pk_test", "51FakeEnvPublishable0000000002")

const config = (stripe: Partial<PaymentConfig["stripe"]> = {}, badges: PaymentConfig["payment_badges"] = null): PaymentConfig => ({
  stripe: { enabled: true, publishable_key: PK_ADMIN, mode: "test", ...stripe },
  payment_badges: badges,
})

describe("parsePaymentConfig", () => {
  it("risposta valida del backend", () => {
    expect(
      parsePaymentConfig({
        stripe: { enabled: true, publishable_key: PK_ADMIN, mode: "test" },
        payment_badges: ["klarna", "visa", "bitcoin"],
      })
    ).toEqual({ stripe: { enabled: true, publishable_key: PK_ADMIN, mode: "test" }, payment_badges: ["visa", "klarna"] })
  })
  it("forma inattesa: null (si torna alle variabili d'ambiente)", () => {
    expect(parsePaymentConfig(null)).toBeNull()
    expect(parsePaymentConfig({})).toBeNull()
    expect(parsePaymentConfig({ stripe: { enabled: "yes" } })).toBeNull()
  })
  it("chiave non pubblicabile (es. una segreta per errore): scartata", () => {
    const parsed = parsePaymentConfig({ stripe: { enabled: true, publishable_key: fakeKey("sk_test", "51FakeSecret00000000000"), mode: "x" } })
    expect(parsed?.stripe).toEqual({ enabled: true, publishable_key: null, mode: null })
    expect(parsed?.payment_badges).toBeNull()
  })
})

describe("chiave pubblicabile e disponibilità di Stripe", () => {
  it("Admin > NEXT_PUBLIC_STRIPE_KEY", () => {
    expect(resolveStripePublishableKey(config(), PK_ENV)).toBe(PK_ADMIN)
    expect(resolveStripePublishableKey(config({ publishable_key: null }), PK_ENV)).toBe(PK_ENV)
    expect(resolveStripePublishableKey(null, PK_ENV)).toBe(PK_ENV)
    expect(resolveStripePublishableKey(config({ publishable_key: null }), " ")).toBeNull()
  })
  it("Stripe offerto solo se attivo nel backend e con una chiave pubblicabile", () => {
    expect(isStripeAvailable(config(), undefined)).toBe(true)
    expect(isStripeAvailable(config({ publishable_key: null }), PK_ENV)).toBe(true)
    expect(isStripeAvailable(config({ publishable_key: null }), undefined)).toBe(false)
    expect(isStripeAvailable(config({ enabled: false }), PK_ENV)).toBe(false)
    // Backend non raggiungibile: comportamento di prima.
    expect(isStripeAvailable(null, undefined)).toBe(true)
  })
  it("Stripe non configurato: niente Stripe nativo al checkout, gli altri metodi restano", () => {
    const providers = [
      { id: "pp_stripe_stripe" },
      { id: "pp_stripe-ideal_stripe" },
      { id: "pp_medusa-payments_acct_1" },
      { id: "pp_paypal_paypal" },
      { id: "pp_system_default" },
    ]
    expect(filterAvailableProviderIds(providers, config({ enabled: false }), PK_ENV).map((p) => p.id)).toEqual([
      "pp_medusa-payments_acct_1",
      "pp_paypal_paypal",
      "pp_system_default",
    ])
    expect(filterAvailableProviderIds(providers, config(), undefined)).toHaveLength(5)
    expect(filterAvailableProviderIds(providers, null, undefined)).toHaveLength(5)
  })
})

describe("loghi", () => {
  it("Admin > NEXT_PUBLIC_PAYMENT_BADGES > predefiniti", () => {
    expect(configuredBadgesFrom(config({}, ["visa", "klarna"]), ["amex"])).toEqual(["visa", "klarna"])
    expect(configuredBadgesFrom(config({}, null), ["amex"])).toEqual(["amex"])
    expect(configuredBadgesFrom(null, null)).toBeNull()
  })
  it("con Stripe spento i loghi carta non compaiono (resta PayPal se c'è)", () => {
    const providers = [{ id: "pp_stripe_stripe" }, { id: "pp_paypal_paypal" }]
    const off = config({ enabled: false }, ["visa", "klarna", "paypal"])
    const ids = filterAvailableProviderIds(providers, off, PK_ENV).map((p) => p.id)
    expect(resolvePaymentBadges(ids, configuredBadgesFrom(off, null))).toEqual(["paypal"])
  })
})
