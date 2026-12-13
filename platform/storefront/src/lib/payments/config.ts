/**
 * Configurazione dei pagamenti dal backend (GET /store/payment-config, impostata
 * da Admin → Impostazioni → Stripe). Modulo puro (niente React, niente fetch),
 * testato in __tests__/config.test.ts.
 *
 * Precedenza: backend > variabili NEXT_PUBLIC_* incluse nel build > predefiniti.
 * Se il backend non risponde (config null) il negozio si comporta come prima,
 * con le sole variabili d'ambiente.
 */

import { isMedusaPayments, PAYMENT_BADGES, type PaymentBadge } from "./methods"

export type StripeMode = "test" | "live"

export type PaymentConfig = {
  stripe: { enabled: boolean; publishable_key: string | null; mode: StripeMode | null }
  /** null = si usano NEXT_PUBLIC_PAYMENT_BADGES o i predefiniti. */
  payment_badges: PaymentBadge[] | null
}

const PUBLISHABLE_KEY_RE = /^pk_(test|live)_[A-Za-z0-9]{10,250}$/

const isBadge = (value: unknown): value is PaymentBadge =>
  typeof value === "string" && (PAYMENT_BADGES as readonly string[]).includes(value)

/** Risposta del backend → configurazione valida, o null se ha una forma inattesa. */
export const parsePaymentConfig = (raw: unknown): PaymentConfig | null => {
  if (!raw || typeof raw !== "object") return null
  const { stripe, payment_badges } = raw as { stripe?: unknown; payment_badges?: unknown }
  if (!stripe || typeof stripe !== "object") return null
  const s = stripe as { enabled?: unknown; publishable_key?: unknown; mode?: unknown }
  if (typeof s.enabled !== "boolean") return null
  const key = typeof s.publishable_key === "string" && PUBLISHABLE_KEY_RE.test(s.publishable_key) ? s.publishable_key : null
  const mode = s.mode === "test" || s.mode === "live" ? s.mode : null
  const badges = Array.isArray(payment_badges)
    ? PAYMENT_BADGES.filter((b) => payment_badges.filter(isBadge).includes(b))
    : null
  return { stripe: { enabled: s.enabled, publishable_key: key, mode }, payment_badges: badges }
}

/** Chiave pubblicabile Stripe: quella dell'Admin, altrimenti NEXT_PUBLIC_STRIPE_KEY. */
export const resolveStripePublishableKey = (
  config: PaymentConfig | null,
  envKey: string | null | undefined
): string | null => config?.stripe.publishable_key ?? (envKey?.trim() || null)

/** Provider Stripe nativi (pp_stripe_…, pp_stripe-ideal_…), esclusi Medusa Payments. */
const isNativeStripe = (providerId: string) => providerId.startsWith("pp_stripe") && !isMedusaPayments(providerId)

/**
 * Stripe si offre solo se il backend lo dà per attivo (chiave segreta presente e
 * coerente) e c'è una chiave pubblicabile per il modulo di pagamento: meglio
 * nessun metodo che uno che si rompe al checkout. Senza config: come prima.
 */
export const isStripeAvailable = (config: PaymentConfig | null, envKey: string | null | undefined): boolean =>
  config === null ? true : config.stripe.enabled && !!resolveStripePublishableKey(config, envKey)

export const filterAvailableProviderIds = <T extends { id: string }>(
  providers: readonly T[],
  config: PaymentConfig | null,
  envKey: string | null | undefined
): T[] => (isStripeAvailable(config, envKey) ? [...providers] : providers.filter((p) => !isNativeStripe(p.id)))

/** Loghi configurati: quelli dell'Admin, altrimenti quelli dell'ambiente (o null = predefiniti). */
export const configuredBadgesFrom = (
  config: PaymentConfig | null,
  envBadges: readonly PaymentBadge[] | null
): readonly PaymentBadge[] | null => config?.payment_badges ?? envBadges
