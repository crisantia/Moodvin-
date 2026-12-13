/**
 * Metodi di pagamento: riconoscimento del provider dal suo id e loghi
 * "pagamenti accettati". Modulo puro (niente React, niente fetch), così è testabile.
 *
 * Id dei provider Medusa: `pp_<provider>_<id in medusa-config>`.
 */

const STRIPE_PREFIX = "pp_stripe"
const STRIPE_CARD_ID = "pp_stripe_stripe"
/** Medusa Payments: un provider per account, `pp_medusa-payments_{account}`. */
const MEDUSA_PAYMENTS_PREFIX = "pp_medusa-payments_"
/** Adyen: `pp_adyen_{id}`; il Drop-in offre carte, Apple Pay e Google Pay. */
const ADYEN_PREFIX = "pp_adyen_"
const PAYPAL_PREFIX = "pp_paypal"
const MANUAL_PREFIX = "pp_system_default"

export const isMedusaPayments = (providerId?: string) => !!providerId?.startsWith(MEDUSA_PAYMENTS_PREFIX)
export const isAdyen = (providerId?: string) => !!providerId?.startsWith(ADYEN_PREFIX)
/** Stripe nativo o Medusa Payments (ignora gli altri provider basati su Stripe). */
export const isStripeLike = (providerId?: string) =>
  !!providerId?.startsWith(STRIPE_PREFIX) || isMedusaPayments(providerId)
/** Provider che raccolgono i dati con il Payment Element di Stripe. */
export const isCardPayment = (providerId?: string) => providerId === STRIPE_CARD_ID || isMedusaPayments(providerId)
export const isPaypal = (providerId?: string) => !!providerId?.startsWith(PAYPAL_PREFIX)
export const isManual = (providerId?: string) => !!providerId?.startsWith(MANUAL_PREFIX)

/**
 * Scegliendo un metodo Stripe va creata subito la sessione di pagamento: il
 * Payment Element (il modulo della carta) si monta solo con il suo client_secret.
 * Senza, il modulo non compare e "Continua" resta disattivato in attesa di una
 * carta che non si può inserire. Già attiva per lo stesso provider: niente da fare.
 */
export const needsSessionOnSelect = (selectedProviderId: string, activeProviderId?: string | null) =>
  isStripeLike(selectedProviderId) && selectedProviderId !== activeProviderId

/** Chiave di traduzione del nome del metodo (common.paymentMethods.<chiave>). */
export type PaymentMethodKey = "card" | "cardOrWallet" | "ideal" | "bancontact" | "paypal" | "invoice"

export const paymentMethodKey = (providerId?: string): PaymentMethodKey | undefined => {
  if (!providerId) return undefined
  if (isCardPayment(providerId)) return "card"
  if (isAdyen(providerId)) return "cardOrWallet"
  if (providerId === "pp_stripe-ideal_stripe") return "ideal"
  if (providerId === "pp_stripe-bancontact_stripe") return "bancontact"
  if (isPaypal(providerId)) return "paypal"
  if (isManual(providerId)) return "invoice"
  return undefined
}

/** Loghi disponibili, nell'ordine in cui vengono mostrati. */
export const PAYMENT_BADGES = ["visa", "mastercard", "amex", "maestro", "klarna", "applepay", "googlepay", "paypal"] as const
export type PaymentBadge = (typeof PAYMENT_BADGES)[number]

/** Senza configurazione: i circuiti carta che Stripe accetta sempre. */
export const DEFAULT_CARD_BADGES: readonly PaymentBadge[] = ["visa", "mastercard", "amex"]

const isBadge = (value: string): value is PaymentBadge => (PAYMENT_BADGES as readonly string[]).includes(value)

/**
 * Legge NEXT_PUBLIC_PAYMENT_BADGES ("visa,mastercard,klarna").
 * Variabile assente o vuota → null (usa i predefiniti); valori sconosciuti ignorati.
 */
export const parsePaymentBadges = (raw?: string | null): PaymentBadge[] | null => {
  if (!raw?.trim()) return null
  const badges = raw
    .split(",")
    .map((s) => s.trim().toLowerCase().replace(/[\s_-]/g, ""))
    .filter(isBadge)
  return [...new Set(badges)]
}

/** Metodi che passano dal checkout del provider con carta (Stripe, Medusa Payments, Adyen). */
const CARD_PROVIDER_BADGES: readonly PaymentBadge[] = PAYMENT_BADGES.filter((b) => b !== "paypal")

/**
 * Loghi da mostrare per i provider attivi nella regione: si mostra solo ciò che
 * il cliente può davvero usare. Klarna, Apple Pay e Google Pay dipendono dalla
 * dashboard Stripe, quindi compaiono solo se elencati in configurazione.
 */
export const resolvePaymentBadges = (
  providerIds: readonly string[],
  configured: readonly PaymentBadge[] | null = null
): PaymentBadge[] => {
  const hasCards = providerIds.some((id) => isStripeLike(id) || isAdyen(id))
  const hasPaypal = providerIds.some(isPaypal)
  const wanted = configured ?? DEFAULT_CARD_BADGES
  const result = new Set<PaymentBadge>()
  if (hasCards) wanted.filter((b) => CARD_PROVIDER_BADGES.includes(b)).forEach((b) => result.add(b))
  if (hasPaypal) result.add("paypal")
  return PAYMENT_BADGES.filter((b) => result.has(b))
}

/** Loghi letti dall'ambiente (inclusi nel bundle: NEXT_PUBLIC_): ripiego se l'Admin non li ha scelti (lib/payments/config.ts). */
export const configuredPaymentBadges = () => parsePaymentBadges(process.env.NEXT_PUBLIC_PAYMENT_BADGES)
