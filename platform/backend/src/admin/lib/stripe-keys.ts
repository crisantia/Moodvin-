/**
 * Controlli immediati sulle chiavi Stripe nella pagina Admin (gli stessi del
 * server in utils/stripe/settings.ts, che resta l'unica fonte di verità: qui
 * servono solo per rispondere prima di inviare). Niente import dal server: il
 * bundle dell'Admin non deve includere zod/framework.
 */

export type StripeMode = "test" | "live"

export const STRIPE_BADGES = ["visa", "mastercard", "amex", "maestro", "klarna", "applepay", "googlepay", "paypal"] as const
export type StripeBadge = (typeof STRIPE_BADGES)[number]

export const STRIPE_BADGE_LABELS: Record<StripeBadge, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  maestro: "Maestro",
  klarna: "Klarna",
  applepay: "Apple Pay",
  googlepay: "Google Pay",
  paypal: "PayPal",
}

export const stripeKeyMode = (key: string | null | undefined): StripeMode | null => {
  const match = /^(?:sk|rk|pk)_(test|live)_/.exec(key ?? "")
  return match ? (match[1] as StripeMode) : null
}

export const validateSecretKey = (key: string): string | null => {
  const k = key.trim()
  if (!/^(sk|rk)_(test|live)_/.test(k)) return "Deve iniziare con sk_test_ o sk_live_ (o rk_ per una chiave con restrizioni)"
  if (!/^(sk|rk)_(test|live)_[A-Za-z0-9]{10,250}$/.test(k)) return "Formato della chiave non valido"
  return null
}

export const validatePublishableKey = (key: string): string | null => {
  const k = key.trim()
  if (!k) return null
  if (!/^pk_(test|live)_/.test(k)) return "Deve iniziare con pk_test_ o pk_live_"
  if (!/^pk_(test|live)_[A-Za-z0-9]{10,250}$/.test(k)) return "Formato della chiave non valido"
  return null
}

export const validateWebhookSecret = (secret: string): string | null => {
  const s = secret.trim()
  if (!s.startsWith("whsec_")) return "Deve iniziare con whsec_"
  if (!/^whsec_[A-Za-z0-9+/=_-]{10,250}$/.test(s)) return "Formato del segreto non valido"
  return null
}

/** Messaggio se le due chiavi sono di modalità diverse (sk_test_ con pk_live_…). */
export const modeMismatch = (secretMode: StripeMode | null, publishableKey: string): string | null => {
  const publishableMode = stripeKeyMode(publishableKey)
  if (!secretMode || !publishableMode || secretMode === publishableMode) return null
  return `La chiave segreta è ${secretMode.toUpperCase()} ma questa è ${publishableMode.toUpperCase()}: devono essere della stessa modalità.`
}
