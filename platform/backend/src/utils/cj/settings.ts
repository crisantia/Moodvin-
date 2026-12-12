import { z } from "@medusajs/framework/zod"
import { secretLast4 } from "../config/secret-crypto"

/**
 * Impostazioni CJ modificabili dall'Admin ("Impostazioni CJ"), salvate nel
 * modulo appConfig sotto "cj/…" (docs/adr/0005-impostazioni-configurabili.md).
 *
 * Precedenza per ogni campo: valore salvato nell'Admin > variabile d'ambiente
 * CJ_* > predefinito del codice. Senza nulla di salvato il comportamento è
 * identico a quello con le sole variabili d'ambiente.
 */

export const CJ_SETTINGS_PREFIX = "cj/"

export type CjSettings = {
  /** Chiave API CJ (segreta, cifrata nel database). "" = non impostata. */
  api_key: string
  /** Ordini di prova: CJ simula pagamento e spedizione. */
  sandbox: boolean
  /** true: CJ scala l'ordine dal saldo (soldi veri); false: si paga a mano su CJ. */
  auto_pay: boolean
  /** Corriere preferito; "" o null = il più economico. */
  logistic_name: string | null
  /** Paese del magazzino CJ predefinito (ISO 3166-1 alpha-2). */
  from_country: string
  /** Richieste al secondo del livello dell'account CJ. */
  qps: number
}

export type CjSettingKey = keyof CjSettings
export const CJ_SETTING_KEYS = ["api_key", "sandbox", "auto_pay", "logistic_name", "from_country", "qps"] as const satisfies readonly CjSettingKey[]
export const CJ_SECRET_KEYS: readonly CjSettingKey[] = ["api_key"]

export const cjSettingPath = (key: CjSettingKey): string => `${CJ_SETTINGS_PREFIX}${key}`

/** Predefiniti del codice (gli stessi di prima: sandbox acceso, pagamento manuale, magazzino CN, 1 richiesta/s). */
export const CJ_SETTING_DEFAULTS: CjSettings = {
  api_key: "",
  sandbox: true,
  auto_pay: false,
  logistic_name: null,
  from_country: "CN",
  qps: 1,
}

export const CJ_QPS_MAX = 10

/** Validazione di ogni campo (corpo della richiesta Admin e valori letti dal database). */
export const cjSettingSchemas = {
  api_key: z
    .string()
    .trim()
    .min(8, "Chiave API troppo corta")
    .max(200, "Chiave API troppo lunga")
    .regex(/^\S+$/, "La chiave API non può contenere spazi"),
  sandbox: z.boolean(),
  auto_pay: z.boolean(),
  logistic_name: z
    .string()
    .trim()
    .max(100, "Nome del corriere troppo lungo")
    .nullable()
    .transform((v) => (v ? v : null)),
  from_country: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Paese: codice ISO di 2 lettere (es. CN, DE, US)")
    .transform((v) => v.toUpperCase()),
  qps: z
    .number()
    .int("Richieste al secondo: numero intero")
    .min(1, "Richieste al secondo: minimo 1")
    .max(CJ_QPS_MAX, `Richieste al secondo: massimo ${CJ_QPS_MAX}`),
} satisfies { [K in CjSettingKey]: z.ZodType<CjSettings[K], unknown> }

/**
 * Corpo di POST /admin/cj/settings: i campi indicati si salvano nell'Admin,
 * quelli in "reset" si cancellano (si torna a .env / predefinito).
 */
export const CjSettingsUpdateSchema = z
  .object({
    api_key: cjSettingSchemas.api_key.optional(),
    sandbox: cjSettingSchemas.sandbox.optional(),
    auto_pay: cjSettingSchemas.auto_pay.optional(),
    logistic_name: cjSettingSchemas.logistic_name.optional(),
    from_country: cjSettingSchemas.from_country.optional(),
    qps: cjSettingSchemas.qps.optional(),
    reset: z.array(z.enum(CJ_SETTING_KEYS)).max(CJ_SETTING_KEYS.length).optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    for (const key of body.reset ?? []) {
      if (body[key] !== undefined) {
        ctx.addIssue({ code: "custom", path: [key], message: `"${key}" non può essere sia salvato sia ripristinato` })
      }
    }
    const touched = CJ_SETTING_KEYS.some((key) => body[key] !== undefined) || (body.reset?.length ?? 0) > 0
    if (!touched) ctx.addIssue({ code: "custom", path: [], message: "Nessuna impostazione da modificare" })
  })
export type CjSettingsUpdate = z.infer<typeof CjSettingsUpdateSchema>

/** Variabili d'ambiente CJ_* → impostazioni (solo quelle presenti e valide). */
export const cjSettingsFromEnv = (env: Record<string, string | undefined>): Partial<CjSettings> => {
  const out: Partial<CjSettings> = {}
  const text = (name: string) => {
    const value = env[name]?.trim()
    return value ? value : undefined
  }
  const apiKey = text("CJ_API_KEY")
  if (apiKey) out.api_key = apiKey
  const qps = Number(text("CJ_QPS"))
  // Dal .env si accetta anche oltre il massimo dell'Admin (livelli CJ superiori), come prima.
  if (Number.isFinite(qps) && qps >= 1) out.qps = Math.floor(qps)
  const sandbox = text("CJ_SANDBOX")
  if (sandbox !== undefined) out.sandbox = sandbox !== "false"
  const autoPay = text("CJ_AUTO_PAY")
  if (autoPay !== undefined) out.auto_pay = autoPay === "true"
  const logistic = text("CJ_LOGISTIC_NAME")
  if (logistic) out.logistic_name = logistic
  const country = text("CJ_FROM_COUNTRY")
  if (country) out.from_country = country.toUpperCase()
  return out
}

export type CjSettingSource = "admin" | "env" | "default"

export type ResolvedCjSettings = {
  values: CjSettings
  sources: Record<CjSettingKey, CjSettingSource>
  /** Valori salvati ma non usabili (non validi o segreto non decifrabile), per avvisare in Admin. */
  warnings: Partial<Record<CjSettingKey, string>>
}

/** Valore salvato nell'Admin: già decodificato, oppure illeggibile (segreto con chiave mancante). */
export type SavedCjValue = { value: unknown; error?: string }

/** Unisce Admin > .env > predefinito, campo per campo. I valori salvati non validi si ignorano. */
export const resolveCjSettings = (
  saved: Partial<Record<CjSettingKey, SavedCjValue>>,
  env: Partial<CjSettings>
): ResolvedCjSettings => {
  const values = { ...CJ_SETTING_DEFAULTS }
  const sources = {} as Record<CjSettingKey, CjSettingSource>
  const warnings: ResolvedCjSettings["warnings"] = {}

  const assign = <K extends CjSettingKey>(key: K) => {
    const stored = saved[key]
    if (stored) {
      if (stored.error) {
        warnings[key] = stored.error
      } else {
        const parsed = cjSettingSchemas[key].safeParse(stored.value)
        if (parsed.success) {
          values[key] = parsed.data as CjSettings[K]
          sources[key] = "admin"
          return
        }
        warnings[key] = "Valore salvato non valido: ignorato"
      }
    }
    if (env[key] !== undefined) {
      values[key] = env[key] as CjSettings[K]
      sources[key] = "env"
      return
    }
    sources[key] = "default"
  }
  CJ_SETTING_KEYS.forEach(assign)
  return { values, sources, warnings }
}

/** Opzioni effettive usate dal codice CJ (client, workflow ordini, import). */
export type CjRuntimeOptions = {
  apiKey: string
  qps: number
  sandbox: boolean
  autoPay: boolean
  logisticName?: string
  defaultFromCountry: string
}

export const toCjRuntimeOptions = (values: CjSettings): CjRuntimeOptions => ({
  apiKey: values.api_key,
  qps: values.qps,
  sandbox: values.sandbox,
  autoPay: values.auto_pay,
  logisticName: values.logistic_name || undefined,
  defaultFromCountry: values.from_country,
})

/** Modifiche da salvare in appConfig per una richiesta di aggiornamento (null = elimina). */
export const cjSettingsChanges = (
  update: CjSettingsUpdate
): { path: string; value: unknown; is_secret: boolean }[] => {
  const changes: { path: string; value: unknown; is_secret: boolean }[] = []
  for (const key of CJ_SETTING_KEYS) {
    const value = update[key]
    // logistic_name null = "il più economico" salvato esplicitamente: si salva "".
    if (value !== undefined) {
      changes.push({ path: cjSettingPath(key), value: value ?? "", is_secret: CJ_SECRET_KEYS.includes(key) })
    }
  }
  for (const key of update.reset ?? []) {
    changes.push({ path: cjSettingPath(key), value: null, is_secret: CJ_SECRET_KEYS.includes(key) })
  }
  return changes
}

export type CjSecretStatus = {
  set: boolean
  last4: string | null
  source: "admin" | "env" | "none"
  warning?: string
}

export type CjFieldView<T> = {
  value: T
  source: CjSettingSource
  updated_at: string | null
  updated_by: string | null
  warning?: string
}

export type CjSettingsView = {
  api_key: CjSecretStatus & { updated_at: string | null; updated_by: string | null }
  sandbox: CjFieldView<boolean>
  auto_pay: CjFieldView<boolean>
  logistic_name: CjFieldView<string | null>
  from_country: CjFieldView<string>
  qps: CjFieldView<number>
}

export type CjSettingAudit = Partial<Record<CjSettingKey, { updated_at: Date | null; updated_by: string | null }>>

/** Vista per l'Admin: mai la chiave API, solo se c'è, le ultime 4 cifre e da dove viene. */
export const presentCjSettings = (resolved: ResolvedCjSettings, audit: CjSettingAudit = {}): CjSettingsView => {
  const meta = (key: CjSettingKey) => {
    const a = resolved.sources[key] === "admin" ? audit[key] : undefined
    return {
      updated_at: a?.updated_at ? a.updated_at.toISOString() : null,
      updated_by: a?.updated_by ?? null,
      ...(resolved.warnings[key] ? { warning: resolved.warnings[key] } : {}),
    }
  }
  const field = <K extends Exclude<CjSettingKey, "api_key">>(key: K): CjFieldView<CjSettings[K]> => ({
    value: resolved.values[key],
    source: resolved.sources[key],
    ...meta(key),
  })
  const key = resolved.values.api_key
  return {
    api_key: {
      set: !!key,
      last4: key ? secretLast4(key) : null,
      source: key ? (resolved.sources.api_key === "admin" ? "admin" : "env") : "none",
      ...meta("api_key"),
    },
    sandbox: field("sandbox"),
    auto_pay: field("auto_pay"),
    logistic_name: field("logistic_name"),
    from_country: field("from_country"),
    qps: field("qps"),
  }
}
