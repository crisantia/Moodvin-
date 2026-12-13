import Stripe from "stripe"
import { stripeKeyMode, type StripeMode } from "./settings"

/**
 * Client Stripe per le verifiche dall'Admin ("Prova connessione"): usa fetch
 * (Node 22), nessun nuovo tentativo e un timeout breve. Il provider di pagamento
 * crea invece i suoi client come il servizio ufficiale (vedi modules/stripe-configurable).
 */
export const STRIPE_CHECK_TIMEOUT_MS = 10_000

export const createStripeCheckClient = (secretKey: string): Stripe =>
  new Stripe(secretKey, {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 0,
    timeout: STRIPE_CHECK_TIMEOUT_MS,
  })

export type StripeAccountCheck = {
  ok: true
  mode: StripeMode | null
  livemode: boolean
  account: {
    id: string | null
    display_name: string | null
    country: string | null
    charges_enabled: boolean | null
  }
}

type AccountReader = Pick<Stripe, "accounts" | "balance">

/**
 * Verifica la chiave con chiamate di sola lettura: prima l'account (id, nome,
 * paese, pagamenti abilitati); se una chiave con restrizioni non può leggerlo, il
 * saldo (conferma solo che la chiave è valida). Nessun pagamento, mai.
 */
export const checkStripeAccount = async (client: AccountReader, secretKey: string): Promise<StripeAccountCheck> => {
  const mode = stripeKeyMode(secretKey)
  try {
    const account = await client.accounts.retrieveCurrent()
    return {
      ok: true,
      mode,
      livemode: mode === "live",
      account: {
        id: account.id ?? null,
        display_name: account.settings?.dashboard?.display_name || account.business_profile?.name || null,
        country: account.country ?? null,
        charges_enabled: typeof account.charges_enabled === "boolean" ? account.charges_enabled : null,
      },
    }
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripePermissionError)) throw error
    const balance = await client.balance.retrieve()
    return {
      ok: true,
      mode,
      livemode: balance.livemode,
      account: { id: null, display_name: null, country: null, charges_enabled: null },
    }
  }
}

export type StripeCheckFailure = { status: number; type: string; code: string | null; message: string }

/**
 * Errore Stripe → risposta per l'Admin. Il messaggio è nostro, non quello di
 * Stripe: quello originale può contenere parte della chiave.
 */
export const describeStripeError = (error: unknown): StripeCheckFailure => {
  const code = error instanceof Stripe.errors.StripeError ? (error.code ?? null) : null
  if (error instanceof Stripe.errors.StripeAuthenticationError) {
    return { status: 502, type: "stripe_error", code, message: "Stripe ha rifiutato la chiave: non valida, revocata o scaduta." }
  }
  if (error instanceof Stripe.errors.StripePermissionError) {
    return { status: 502, type: "stripe_error", code, message: "La chiave non ha i permessi per leggere account e saldo." }
  }
  if (error instanceof Stripe.errors.StripeRateLimitError) {
    return { status: 502, type: "stripe_error", code, message: "Troppe richieste a Stripe: riprova tra qualche secondo." }
  }
  if (error instanceof Stripe.errors.StripeConnectionError) {
    return { status: 502, type: "stripe_error", code, message: "Stripe non è raggiungibile dal server: controlla la connessione e riprova." }
  }
  if (error instanceof Stripe.errors.StripeError) {
    return { status: 502, type: "stripe_error", code, message: `Errore di Stripe${code ? ` (${code})` : ""}.` }
  }
  return { status: 502, type: "stripe_error", code: null, message: "Verifica non riuscita: errore imprevisto." }
}
