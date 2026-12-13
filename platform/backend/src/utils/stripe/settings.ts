import { z } from "@medusajs/framework/zod"
import { secretLast4 } from "../config/secret-crypto"

/**
 * Impostazioni Stripe modificabili dall'Admin ("Impostazioni → Stripe"), salvate
 * nel modulo appConfig sotto "stripe/…" (docs/adr/0007-stripe-configurabile-da-admin.md).
 * Funzioni pure: le usano il provider di pagamento, le rotte Admin/Store e i test.
 *
 * Precedenza per ogni campo: valore salvato nell'Admin > variabile d'ambiente
 * STRIPE_* > predefinito. Senza nulla di salvato il comportamento è identico a
 * quello con le sole variabili d'ambiente (setup precedenti invariati).
 */

export const STRIPE_SETTINGS_PREFIX = "stripe/"

/** Loghi "pagamenti accettati" (gli stessi id dello storefront, lib/payments/methods.ts). */
export const STRIPE_PAYMENT_BADGES = [
  "visa",
  "mastercard",
  "amex",
  "maestro",
  "klarna",
  "applepay",
  "googlepay",
  "paypal",
] as const
export type StripePaymentBadge = (typeof STRIPE_PAYMENT_BADGES)[number]

export type StripeSettings = {
  /** Chiave segreta sk_/rk_ (cifrata nel database). "" = non impostata. */
  secret_key: string
  /** Chiave pubblicabile pk_ (pubblica: va al browser). "" = non impostata (lo storefront usa NEXT_PUBLIC_STRIPE_KEY). */
  publishable_key: string
  /** Segreto di firma del webhook whsec_ (cifrato). "" = non impostato: i webhook vengono rifiutati. */
  webhook_secret: string
  /** true: il Payment Element mostra i metodi attivi nella dashboard Stripe; false: solo carta. */
  automatic_payment_methods: boolean
  /** Loghi da mostrare nel negozio; null = decide lo storefront (NEXT_PUBLIC_PAYMENT_BADGES o predefiniti). */
  payment_badges: StripePaymentBadge[] | null
}

export type StripeSettingKey = keyof StripeSettings
export const STRIPE_SETTING_KEYS = [
  "secret_key",
  "publishable_key",
  "webhook_secret",
  "automatic_payment_methods",
  "payment_badges",
] as const satisfies readonly StripeSettingKey[]
export const STRIPE_SECRET_KEYS: readonly StripeSettingKey[] = ["secret_key", "webhook_secret"]

export const stripeSettingPath = (key: StripeSettingKey): string => `${STRIPE_SETTINGS_PREFIX}${key}`

export const STRIPE_SETTING_DEFAULTS: StripeSettings = {
  secret_key: "",
  publishable_key: "",
  webhook_secret: "",
  automatic_payment_methods: true,
  payment_badges: null,
}

/** Eventi da attivare sull'endpoint webhook nella dashboard Stripe (quelli gestiti dal provider Medusa). */
export const STRIPE_WEBHOOK_EVENTS = [
  "payment_intent.succeeded",
  "payment_intent.payment_failed",
  "payment_intent.amount_capturable_updated",
  "payment_intent.canceled",
  "payment_intent.partially_funded",
] as const

/** Percorso del webhook: provider "stripe" registrato con id "stripe" → pp_stripe_stripe. */
export const STRIPE_WEBHOOK_PATH = "/hooks/payment/stripe_stripe"

export type StripeMode = "test" | "live"

// Le chiavi Stripe sono alfanumeriche dopo il prefisso (in pratica 24–250 caratteri).
const SECRET_KEY_RE = /^(sk|rk)_(test|live)_[A-Za-z0-9]{10,250}$/
const PUBLISHABLE_KEY_RE = /^pk_(test|live)_[A-Za-z0-9]{10,250}$/
const WEBHOOK_SECRET_RE = /^whsec_[A-Za-z0-9+/=_-]{10,250}$/

/** Modalità dal prefisso della chiave (sk_test_, pk_live_…); null se non riconoscibile. */
export const stripeKeyMode = (key: string | null | undefined): StripeMode | null => {
  const match = /^(?:sk|rk|pk)_(test|live)_/.exec(key ?? "")
  return match ? (match[1] as StripeMode) : null
}

/**
 * Segreto mascherato per l'Admin: prefisso + •••• + ultime 4 cifre
 * ("sk_test_••••4242", "whsec_••••abcd"). Mai il valore intero.
 */
export const maskStripeSecret = (secret: string | null | undefined): string | null => {
  if (!secret) return null
  const prefix = /^(?:(?:sk|rk|pk)_(?:test|live)_|whsec_)/.exec(secret)?.[0] ?? ""
  // Un segreto troppo corto non si mostra nemmeno in parte.
  if (secret.length - prefix.length < 8) return `${prefix}••••`
  return `${prefix}••••${secretLast4(secret)}`
}

const trimmedKey = (re: RegExp, message: string) =>
  z
    .string()
    .trim()
    .regex(re, message)

/** Validazione di ogni campo (corpo della richiesta Admin e valori letti dal database). */
export const stripeSettingSchemas = {
  secret_key: trimmedKey(
    SECRET_KEY_RE,
    "Chiave segreta non valida: deve iniziare con sk_test_ o sk_live_ (o rk_ per una chiave con restrizioni)"
  ),
  publishable_key: trimmedKey(PUBLISHABLE_KEY_RE, "Chiave pubblicabile non valida: deve iniziare con pk_test_ o pk_live_"),
  webhook_secret: trimmedKey(WEBHOOK_SECRET_RE, "Segreto del webhook non valido: deve iniziare con whsec_"),
  automatic_payment_methods: z.boolean(),
  payment_badges: z
    .array(z.enum(STRIPE_PAYMENT_BADGES))
    .max(STRIPE_PAYMENT_BADGES.length)
    // Ordine stabile e senza doppioni, come li mostra lo storefront.
    .transform((list) => STRIPE_PAYMENT_BADGES.filter((b) => list.includes(b)))
    .nullable(),
} satisfies { [K in StripeSettingKey]: z.ZodType<StripeSettings[K], unknown> }

/**
 * Corpo di POST /admin/stripe/settings: i campi indicati si salvano nell'Admin,
 * quelli in "reset" si cancellano (si torna a .env / predefinito).
 * La coerenza test/live tra le chiavi si controlla nel workflow, perché dipende
 * anche dai valori già salvati o del .env.
 */
export const StripeSettingsUpdateSchema = z
  .object({
    secret_key: stripeSettingSchemas.secret_key.optional(),
    publishable_key: stripeSettingSchemas.publishable_key.optional(),
    webhook_secret: stripeSettingSchemas.webhook_secret.optional(),
    automatic_payment_methods: stripeSettingSchemas.automatic_payment_methods.optional(),
    payment_badges: stripeSettingSchemas.payment_badges.optional(),
    reset: z.array(z.enum(STRIPE_SETTING_KEYS)).max(STRIPE_SETTING_KEYS.length).optional(),
    /** Versione letta con GET: se nel frattempo è cambiata, il salvataggio viene rifiutato (409). */
    version: z.string().trim().regex(/^[0-9a-f]{16}$/, "Versione non valida").optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    for (const key of body.reset ?? []) {
      if (body[key] !== undefined) {
        ctx.addIssue({ code: "custom", path: [key], message: `"${key}" non può essere sia salvato sia ripristinato` })
      }
    }
    const touched = STRIPE_SETTING_KEYS.some((key) => body[key] !== undefined) || (body.reset?.length ?? 0) > 0
    if (!touched) ctx.addIssue({ code: "custom", path: [], message: "Nessuna impostazione da modificare" })
  })
export type StripeSettingsUpdate = z.infer<typeof StripeSettingsUpdateSchema>

/** Corpo di POST /admin/stripe/settings/test-connection: senza chiave si prova quella salvata. */
export const StripeTestConnectionSchema = z
  .object({ secret_key: stripeSettingSchemas.secret_key.optional() })
  .strict()
export type StripeTestConnection = z.infer<typeof StripeTestConnectionSchema>

/** Variabili d'ambiente → impostazioni (solo quelle presenti; nessuna validazione, come prima). */
export const stripeSettingsFromEnv = (env: Record<string, string | undefined>): Partial<StripeSettings> => {
  const out: Partial<StripeSettings> = {}
  const text = (name: string) => {
    const value = env[name]?.trim()
    return value ? value : undefined
  }
  const secret = text("STRIPE_API_KEY")
  if (secret) out.secret_key = secret
  const publishable = text("STRIPE_PUBLISHABLE_KEY")
  if (publishable) out.publishable_key = publishable
  const webhook = text("STRIPE_WEBHOOK_SECRET")
  if (webhook) out.webhook_secret = webhook
  const automatic = text("STRIPE_AUTOMATIC_PAYMENT_METHODS")
  // Come prima in medusa-config.ts: tutto tranne "false" lascia attivi i metodi automatici.
  if (automatic !== undefined) out.automatic_payment_methods = automatic !== "false"
  return out
}

/** Opzioni del provider in medusa-config.ts (livello ".env"): solo i valori presenti. */
export type StripeEnvProviderOptions = {
  apiKey?: string
  webhookSecret?: string
  automaticPaymentMethods?: boolean
  publishableKey?: string
}

export const stripeProviderOptionsFromEnv = (env: Record<string, string | undefined>): StripeEnvProviderOptions => {
  const s = stripeSettingsFromEnv(env)
  const out: StripeEnvProviderOptions = {}
  if (s.secret_key) out.apiKey = s.secret_key
  if (s.webhook_secret) out.webhookSecret = s.webhook_secret
  if (s.automatic_payment_methods !== undefined) out.automaticPaymentMethods = s.automatic_payment_methods
  if (s.publishable_key) out.publishableKey = s.publishable_key
  return out
}

/** Livello ".env" letto dalle opzioni del provider. */
export const stripeEnvFromProviderOptions = (options: Record<string, unknown> | undefined): Partial<StripeSettings> => {
  const out: Partial<StripeSettings> = {}
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)
  const apiKey = str(options?.apiKey)
  if (apiKey) out.secret_key = apiKey
  const webhook = str(options?.webhookSecret)
  if (webhook) out.webhook_secret = webhook
  const publishable = str(options?.publishableKey)
  if (publishable) out.publishable_key = publishable
  if (typeof options?.automaticPaymentMethods === "boolean") out.automatic_payment_methods = options.automaticPaymentMethods
  return out
}

export type StripeSettingSource = "admin" | "env" | "default"

/** Valore salvato nell'Admin: già decodificato, oppure illeggibile (segreto con chiave di cifratura mancante). */
export type SavedStripeValue = { value: unknown; error?: string }

export type ResolvedStripeSettings = {
  values: StripeSettings
  sources: Record<StripeSettingKey, StripeSettingSource>
  /** Valori salvati ma non usabili (non validi o segreto non decifrabile), per avvisare in Admin. */
  warnings: Partial<Record<StripeSettingKey, string>>
}

/** Unisce Admin > .env > predefinito, campo per campo. I valori salvati non validi si ignorano. */
export const resolveStripeSettings = (
  saved: Partial<Record<StripeSettingKey, SavedStripeValue>>,
  env: Partial<StripeSettings>
): ResolvedStripeSettings => {
  const values = { ...STRIPE_SETTING_DEFAULTS }
  const sources = {} as Record<StripeSettingKey, StripeSettingSource>
  const warnings: ResolvedStripeSettings["warnings"] = {}

  const assign = <K extends StripeSettingKey>(key: K) => {
    const stored = saved[key]
    if (stored) {
      if (stored.error) {
        warnings[key] = stored.error
      } else {
        const parsed = stripeSettingSchemas[key].safeParse(stored.value)
        if (parsed.success) {
          values[key] = parsed.data as StripeSettings[K]
          sources[key] = "admin"
          return
        }
        warnings[key] = "Valore salvato non valido: ignorato"
      }
    }
    if (env[key] !== undefined) {
      values[key] = env[key] as StripeSettings[K]
      sources[key] = "env"
      return
    }
    sources[key] = "default"
  }
  STRIPE_SETTING_KEYS.forEach(assign)
  return { values, sources, warnings }
}

/** Valori salvati dopo un aggiornamento (per controllare la coerenza prima di scrivere). */
export const applyStripeUpdate = (
  saved: Partial<Record<StripeSettingKey, SavedStripeValue>>,
  update: StripeSettingsUpdate
): Partial<Record<StripeSettingKey, SavedStripeValue>> => {
  const next = { ...saved }
  for (const key of STRIPE_SETTING_KEYS) {
    if (update[key] !== undefined) next[key] = { value: update[key] }
  }
  for (const key of update.reset ?? []) delete next[key]
  return next
}

/**
 * Problemi di coerenza delle chiavi effettive (mai i valori nei messaggi):
 * modalità diverse tra chiave segreta e pubblicabile, prefissi sbagliati.
 */
export const stripeConsistencyErrors = (values: StripeSettings): string[] => {
  const errors: string[] = []
  const secretMode = stripeKeyMode(values.secret_key)
  const publishableMode = stripeKeyMode(values.publishable_key)
  if (values.secret_key && !/^(sk|rk)_/.test(values.secret_key)) {
    errors.push("La chiave segreta deve iniziare con sk_ (o rk_): sembra un altro tipo di chiave")
  }
  if (values.publishable_key && !values.publishable_key.startsWith("pk_")) {
    errors.push("La chiave pubblicabile deve iniziare con pk_")
  }
  if (secretMode && publishableMode && secretMode !== publishableMode) {
    errors.push(
      `Le chiavi non sono della stessa modalità: la segreta è ${secretMode.toUpperCase()}, la pubblicabile è ${publishableMode.toUpperCase()}. Usa sk_test_ con pk_test_ oppure sk_live_ con pk_live_.`
    )
  }
  return errors
}

/** Campi la cui modifica richiede chiavi coerenti (le altre modifiche non vengono bloccate da un problema già presente). */
const KEY_FIELDS: readonly StripeSettingKey[] = ["secret_key", "publishable_key"]

export const stripeUpdateTouchesKeys = (update: StripeSettingsUpdate): boolean =>
  KEY_FIELDS.some((key) => update[key] !== undefined || (update.reset ?? []).includes(key))

export type StripeReadiness = {
  /** Si può offrire Stripe al checkout: chiave segreta presente e chiavi coerenti. */
  enabled: boolean
  mode: StripeMode | null
  issues: string[]
}

/**
 * Stato di Stripe per il negozio. La chiave pubblicabile non è obbligatoria qui:
 * nei setup precedenti sta solo nello storefront (NEXT_PUBLIC_STRIPE_KEY).
 */
export const stripeReadiness = (values: StripeSettings): StripeReadiness => {
  const issues = stripeConsistencyErrors(values)
  if (!values.secret_key) issues.unshift("Chiave segreta mancante: Stripe non è attivo")
  else if (!values.webhook_secret) {
    issues.push("Segreto del webhook mancante: Stripe non potrà confermare i pagamenti asincroni (3D Secure, Klarna…)")
  }
  const blocking = !values.secret_key || stripeConsistencyErrors(values).length > 0
  return {
    enabled: !blocking,
    mode: stripeKeyMode(values.secret_key) ?? stripeKeyMode(values.publishable_key),
    issues,
  }
}

/** Provider Stripe (carta + metodi automatici) da attivare sulle regioni. */
export const STRIPE_CARD_PROVIDER_ID = "pp_stripe_stripe"

export type StripeCheckoutVisibility = {
  /** I clienti vedono Stripe al checkout: chiavi a posto e almeno una regione con Stripe. */
  visible: boolean
  /** Cosa manca, in ordine, con dove si sistema. Vuoto se visibile. */
  missing: string[]
  /** Regioni con Stripe attivo. */
  regions: string[]
}

/**
 * Stripe compare al checkout solo con: chiave segreta valida (readiness), chiave
 * pubblicabile (serve al browser per il modulo carta) e Stripe attivo su almeno
 * una regione. Lo stesso criterio dello storefront (isStripeAvailable + provider
 * della regione), così il badge dell'Admin non promette ciò che il cliente non vede.
 */
export const stripeCheckoutVisibility = (
  values: StripeSettings,
  regionsWithStripe: readonly string[]
): StripeCheckoutVisibility => {
  const missing: string[] = []
  if (!stripeReadiness(values).enabled) missing.push("Chiave segreta mancante o non valida")
  if (!PUBLISHABLE_KEY_RE.test(values.publishable_key)) {
    missing.push("Chiave pubblicabile mancante: senza, il modulo della carta non può comparire")
  }
  if (regionsWithStripe.length === 0) {
    missing.push("Stripe non è attivo su nessuna regione: Impostazioni → Regioni → Modifica → Fornitori di pagamento")
  }
  return { visible: missing.length === 0, missing, regions: [...regionsWithStripe] }
}

/** Configurazione pubblica per lo storefront (GET /store/payment-config): mai segreti. */
export type PublicPaymentConfig = {
  stripe: { enabled: boolean; publishable_key: string | null; mode: StripeMode | null }
  /** null = lo storefront usa NEXT_PUBLIC_PAYMENT_BADGES o i predefiniti. */
  payment_badges: StripePaymentBadge[] | null
}

export const publicPaymentConfig = (values: StripeSettings): PublicPaymentConfig => {
  const readiness = stripeReadiness(values)
  const publishable = PUBLISHABLE_KEY_RE.test(values.publishable_key) ? values.publishable_key : null
  return {
    stripe: { enabled: readiness.enabled, publishable_key: publishable, mode: readiness.mode },
    payment_badges: values.payment_badges,
  }
}

/** Modifiche da salvare in appConfig per una richiesta di aggiornamento (null = elimina). */
export const stripeSettingsChanges = (
  update: StripeSettingsUpdate
): { path: string; value: unknown; is_secret: boolean }[] => {
  const changes: { path: string; value: unknown; is_secret: boolean }[] = []
  for (const key of STRIPE_SETTING_KEYS) {
    const value = update[key]
    if (value !== undefined) {
      // payment_badges null = "decide lo storefront" salvato esplicitamente: equivale a ripristinare.
      changes.push({ path: stripeSettingPath(key), value, is_secret: STRIPE_SECRET_KEYS.includes(key) })
    }
  }
  for (const key of update.reset ?? []) {
    changes.push({ path: stripeSettingPath(key), value: null, is_secret: STRIPE_SECRET_KEYS.includes(key) })
  }
  return changes
}

export type StripeSettingAudit = Partial<Record<StripeSettingKey, { updated_at: Date | null; updated_by: string | null }>>

type FieldMeta = { source: StripeSettingSource; updated_at: string | null; updated_by: string | null; warning?: string }

export type StripeSecretView = FieldMeta & {
  set: boolean
  /** "sk_test_••••4242": mai il valore intero. */
  masked: string | null
}

export type StripeSettingsView = {
  secret_key: StripeSecretView & { mode: StripeMode | null }
  webhook_secret: StripeSecretView
  publishable_key: FieldMeta & { value: string | null; mode: StripeMode | null }
  automatic_payment_methods: FieldMeta & { value: boolean }
  payment_badges: FieldMeta & { value: StripePaymentBadge[] | null }
}

/** Vista per l'Admin: segreti solo mascherati, fonte e autore di ogni campo. */
export const presentStripeSettings = (
  resolved: ResolvedStripeSettings,
  audit: StripeSettingAudit = {}
): StripeSettingsView => {
  const meta = (key: StripeSettingKey): FieldMeta => {
    const a = resolved.sources[key] === "admin" ? audit[key] : undefined
    return {
      source: resolved.sources[key],
      updated_at: a?.updated_at ? a.updated_at.toISOString() : null,
      updated_by: a?.updated_by ?? null,
      ...(resolved.warnings[key] ? { warning: resolved.warnings[key] } : {}),
    }
  }
  const secret = (key: "secret_key" | "webhook_secret"): StripeSecretView => {
    const value = resolved.values[key]
    return { ...meta(key), set: !!value, masked: maskStripeSecret(value) }
  }
  const { values } = resolved
  return {
    secret_key: { ...secret("secret_key"), mode: stripeKeyMode(values.secret_key) },
    webhook_secret: secret("webhook_secret"),
    publishable_key: {
      ...meta("publishable_key"),
      value: values.publishable_key || null,
      mode: stripeKeyMode(values.publishable_key),
    },
    automatic_payment_methods: { ...meta("automatic_payment_methods"), value: values.automatic_payment_methods },
    payment_badges: { ...meta("payment_badges"), value: values.payment_badges },
  }
}

/** URL del webhook da configurare nella dashboard Stripe. */
export const stripeWebhookUrl = (backendUrl: string): string => `${backendUrl.replace(/\/+$/, "")}${STRIPE_WEBHOOK_PATH}`
