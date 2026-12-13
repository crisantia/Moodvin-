import type { MedusaRequest } from "@medusajs/framework/http"
import type { IUserModuleService, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../../modules/app-config"
import {
  presentStripeSettings,
  STRIPE_CARD_PROVIDER_ID,
  type StripeCheckoutVisibility,
  stripeCheckoutVisibility,
  STRIPE_SETTINGS_PREFIX,
  STRIPE_WEBHOOK_EVENTS,
  type StripeReadiness,
  stripeReadiness,
  type StripeSettingKey,
  stripeSettingsFromEnv,
  type StripeSettingsView,
  stripeWebhookUrl,
} from "../../../../utils/stripe/settings"
import { loadStripeSettings, STRIPE_SETTINGS_TTL_MS, stripeSettingsVersion } from "../../../../utils/stripe/settings-source"

export type StripeSettingsHistoryEntry = {
  key: StripeSettingKey
  action: "set" | "reset" | "restore"
  actor_id: string | null
  /** Email dell'utente Admin, se esiste ancora. */
  actor: string | null
  created_at: string
}

export type AdminStripeSettingsResponse = {
  settings: StripeSettingsView
  status: StripeReadiness
  /** Cosa vede il cliente al checkout: chiavi + regioni con Stripe. */
  checkout: StripeCheckoutVisibility
  /** Da rimandare con il salvataggio (409 se nel frattempo qualcuno ha salvato). */
  version: string
  /** false = SETTINGS_ENCRYPTION_KEY mancante: chiave segreta e segreto webhook non si salvano dall'Admin. */
  encryption_available: boolean
  /** Entro quanti secondi le altre istanze del server vedono un salvataggio. */
  propagation_seconds: number
  webhook: { url: string; events: readonly string[] }
  /** Ultime modifiche: chi, quale campo, quando (mai valori). */
  history: StripeSettingsHistoryEntry[]
}

/** URL pubblico del backend: MEDUSA_BACKEND_URL, altrimenti quello della richiesta. */
export const backendPublicUrl = (req: Pick<MedusaRequest, "protocol" | "get">): string => {
  const configured = process.env.MEDUSA_BACKEND_URL?.trim()
  if (configured && /^https?:\/\//.test(configured)) return configured.replace(/\/+$/, "")
  const proto = req.get("x-forwarded-proto")?.split(",")[0]?.trim() || req.protocol
  const host = req.get("x-forwarded-host")?.split(",")[0]?.trim() || req.get("host") || "localhost:9000"
  return `${proto}://${host}`
}

const loadHistory = async (scope: MedusaContainer, appConfig: AppConfigModuleService): Promise<StripeSettingsHistoryEntry[]> => {
  const log = await appConfig.listAuditLog(STRIPE_SETTINGS_PREFIX, { limit: 20 })
  const ids = [...new Set(log.map((e) => e.actor_id).filter((id): id is string => !!id))]
  const emails = new Map<string, string>()
  if (ids.length) {
    try {
      const users = await scope.resolve<IUserModuleService>(Modules.USER).listUsers({ id: ids }, { select: ["id", "email"] })
      users.forEach((u) => emails.set(u.id, u.email))
    } catch {
      // Storico senza email piuttosto che niente.
    }
  }
  return log.map((e) => ({
    key: e.path.slice(STRIPE_SETTINGS_PREFIX.length) as StripeSettingKey,
    action: e.action,
    actor_id: e.actor_id,
    actor: e.actor_id ? (emails.get(e.actor_id) ?? null) : null,
    created_at: e.created_at.toISOString(),
  }))
}

/** Nomi delle regioni con Stripe (pp_stripe_stripe) tra i fornitori di pagamento. */
export const loadRegionsWithStripe = async (scope: MedusaContainer): Promise<string[]> => {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "region", fields: ["name", "payment_providers.id"] })
  return (data as { name: string; payment_providers?: ({ id: string } | null)[] | null }[])
    .filter((r) => r.payment_providers?.some((p) => p?.id === STRIPE_CARD_PROVIDER_ID))
    .map((r) => r.name)
}

/** Impostazioni lette ora dal database: segreti solo mascherati. */
export const loadStripeSettingsResponse = async (req: MedusaRequest): Promise<AdminStripeSettingsResponse> => {
  const appConfig = req.scope.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
  const state = await loadStripeSettings(appConfig, stripeSettingsFromEnv(process.env))
  return {
    settings: presentStripeSettings(state, state.audit),
    status: stripeReadiness(state.values),
    checkout: stripeCheckoutVisibility(state.values, await loadRegionsWithStripe(req.scope)),
    version: stripeSettingsVersion(state.audit),
    encryption_available: appConfig.canEncrypt(),
    propagation_seconds: Math.round(STRIPE_SETTINGS_TTL_MS / 1000),
    webhook: { url: stripeWebhookUrl(backendPublicUrl(req)), events: STRIPE_WEBHOOK_EVENTS },
    history: await loadHistory(req.scope, appConfig),
  }
}
