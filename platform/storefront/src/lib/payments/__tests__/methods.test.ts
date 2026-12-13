import { describe, expect, it } from "vitest"
import {
  isCardPayment,
  isManual,
  isStripeLike,
  needsSessionOnSelect,
  parsePaymentBadges,
  paymentMethodKey,
  resolvePaymentBadges,
} from "../methods"

describe("paymentMethodKey", () => {
  it.each([
    ["pp_stripe_stripe", "card"],
    ["pp_medusa-payments_acct_123", "card"],
    ["pp_adyen_adyen", "cardOrWallet"],
    ["pp_stripe-ideal_stripe", "ideal"],
    ["pp_stripe-bancontact_stripe", "bancontact"],
    ["pp_paypal_paypal", "paypal"],
    ["pp_system_default", "invoice"],
  ])("%s → %s", (id, key) => {
    expect(paymentMethodKey(id)).toBe(key)
  })

  it("provider sconosciuto o mancante: undefined (si mostra l'id)", () => {
    expect(paymentMethodKey("pp_foo_bar")).toBeUndefined()
    expect(paymentMethodKey(undefined)).toBeUndefined()
  })
})

describe("predicati dei provider", () => {
  it("Stripe con Payment Element solo per la carta nativa e Medusa Payments", () => {
    expect(isCardPayment("pp_stripe_stripe")).toBe(true)
    expect(isCardPayment("pp_stripe-ideal_stripe")).toBe(false)
    expect(isStripeLike("pp_stripe-ideal_stripe")).toBe(true)
    expect(isManual("pp_system_default")).toBe(true)
    expect(isManual(undefined)).toBe(false)
  })
})

describe("parsePaymentBadges", () => {
  it("assente o vuota: null (predefiniti)", () => {
    expect(parsePaymentBadges(undefined)).toBeNull()
    expect(parsePaymentBadges("  ")).toBeNull()
  })
  it("normalizza, toglie duplicati e valori sconosciuti", () => {
    expect(parsePaymentBadges(" Visa, MASTERCARD,klarna,visa, bitcoin, apple-pay")).toEqual([
      "visa",
      "mastercard",
      "klarna",
      "applepay",
    ])
  })
})

describe("resolvePaymentBadges", () => {
  it("solo pagamento manuale: nessun logo", () => {
    expect(resolvePaymentBadges(["pp_system_default"])).toEqual([])
  })
  it("Stripe senza configurazione: circuiti carta predefiniti", () => {
    expect(resolvePaymentBadges(["pp_stripe_stripe", "pp_system_default"])).toEqual(["visa", "mastercard", "amex"])
  })
  it("Klarna compare solo se configurato e con Stripe attivo", () => {
    const configured = parsePaymentBadges("visa,mastercard,klarna")
    expect(resolvePaymentBadges(["pp_stripe_stripe"], configured)).toEqual(["visa", "mastercard", "klarna"])
    expect(resolvePaymentBadges(["pp_system_default"], configured)).toEqual([])
  })
  it("PayPal compare se c'è il provider PayPal, anche senza configurazione", () => {
    expect(resolvePaymentBadges(["pp_paypal_paypal"], parsePaymentBadges("visa"))).toEqual(["paypal"])
  })
  it("ordine stabile indipendente dalla configurazione", () => {
    expect(resolvePaymentBadges(["pp_stripe_stripe"], parsePaymentBadges("klarna,amex,visa"))).toEqual([
      "visa",
      "amex",
      "klarna",
    ])
  })
})

describe("needsSessionOnSelect", () => {
  it("Stripe scelto senza sessione: va creata (altrimenti il modulo carta non compare)", () => {
    expect(needsSessionOnSelect("pp_stripe_stripe", undefined)).toBe(true)
    expect(needsSessionOnSelect("pp_stripe_stripe", null)).toBe(true)
  })
  it("Stripe scelto con una sessione di un altro metodo (es. pagamento su fattura): va creata", () => {
    expect(needsSessionOnSelect("pp_stripe_stripe", "pp_system_default")).toBe(true)
  })
  it("Stripe già attivo: nessuna nuova sessione", () => {
    expect(needsSessionOnSelect("pp_stripe_stripe", "pp_stripe_stripe")).toBe(false)
  })
  it("metodi non Stripe: la sessione si crea al click su Continua, non alla scelta", () => {
    expect(needsSessionOnSelect("pp_system_default", undefined)).toBe(false)
    expect(needsSessionOnSelect("pp_paypal_paypal", "pp_stripe_stripe")).toBe(false)
  })
  it("Medusa Payments si comporta come Stripe", () => {
    expect(needsSessionOnSelect("pp_medusa-payments_acct_1", undefined)).toBe(true)
  })
})
