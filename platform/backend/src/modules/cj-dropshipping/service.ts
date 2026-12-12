import { MedusaService } from "@medusajs/framework/utils"
import { CjClient } from "./lib/client"
import { fingerprintTokenStore, type CjTokenRow, type CjTokenRowData } from "./lib/token-store"
import { CjCategoryPricingRule, CjOrder, CjPricingSettings, CjProduct, CjToken, CjVariant, CjWebhookEvent } from "./models"
import { normalizePricingSettings, pricingSettingsFromEnv, type PricingSettings } from "../../utils/cj/pricing"
import {
  CJ_SETTING_KEYS,
  CJ_SETTINGS_PREFIX,
  cjSettingPath,
  resolveCjSettings,
  toCjRuntimeOptions,
  type CjRuntimeOptions,
  type CjSettingAudit,
  type CjSettingKey,
  type ResolvedCjSettings,
  type SavedCjValue,
} from "../../utils/cj/settings"
import { secretFingerprint } from "../../utils/config/secret-crypto"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../app-config"
import type { CjModuleOptions } from "./types"

type InjectedDependencies = Record<string, unknown>

/** Per quanto si riusano le impostazioni lette (le altre istanze vedono un salvataggio entro questo tempo). */
export const CJ_SETTINGS_TTL_MS = 30_000

export const CJ_NOT_CONFIGURED_ERROR =
  "CJdropshipping non configurato: inserisci la chiave API in Admin → CJdropshipping → Impostazioni CJ (o CJ_API_KEY nel .env)"

/** Impostazioni effettive con l'audit dei valori salvati nell'Admin. */
export type CjSettingsState = ResolvedCjSettings & { audit: CjSettingAudit }

/**
 * Modulo CJdropshipping: dati dell'integrazione (prodotti, varianti, ordini,
 * token, eventi webhook) + client dell'API CJ.
 * La logica di business sta nei workflow (src/workflows/cj), non qui.
 *
 * Le impostazioni (chiave API, sandbox, pagamento automatico…) si leggono a ogni
 * uso: Admin (modulo appConfig, dichiarato come dipendenza in medusa-config.ts)
 * > variabili CJ_* (opzioni del modulo) > predefiniti. Restano in memoria per
 * CJ_SETTINGS_TTL_MS e si rileggono subito dopo un salvataggio (invalidateSettings).
 */
class CjDropshippingModuleService extends MedusaService({
  CjProduct,
  CjVariant,
  CjOrder,
  CjToken,
  CjWebhookEvent,
  CjPricingSettings,
  CjCategoryPricingRule,
}) {
  /** Livello ".env": solo le variabili CJ_* presenti. */
  protected readonly env_: CjModuleOptions
  private readonly container_: InjectedDependencies
  private settings_: { at: number; state: CjSettingsState } | null = null
  private settingsInFlight_: Promise<CjSettingsState> | null = null
  private generation_ = 0
  private client_: { signature: string; client: CjClient } | null = null

  constructor(container: InjectedDependencies, options: CjModuleOptions = {}) {
    // eslint-disable-next-line prefer-rest-params
    super(...arguments)
    this.container_ = container
    this.env_ = { ...options }
  }

  // ------------------------------------------------------------ impostazioni

  /** Impostazioni effettive con fonte di ogni campo ("admin" | "env" | "default"). */
  async getSettings({ fresh = false }: { fresh?: boolean } = {}): Promise<CjSettingsState> {
    if (fresh) this.invalidateSettings()
    const cached = this.settings_
    if (cached && Date.now() - cached.at < CJ_SETTINGS_TTL_MS) return cached.state
    // Una sola lettura alla volta anche con molte richieste in parallelo. Una lettura
    // partita prima di un'invalidazione non finisce in memoria (generazione diversa).
    if (!this.settingsInFlight_) {
      const generation = this.generation_
      const load = this.loadSettings()
        .then((state) => {
          if (generation === this.generation_) this.settings_ = { at: Date.now(), state }
          return state
        })
        .finally(() => {
          if (this.settingsInFlight_ === load) this.settingsInFlight_ = null
        })
      this.settingsInFlight_ = load
    }
    return this.settingsInFlight_
  }

  /** Dimentica le impostazioni in memoria: la prossima lettura va al database (dopo un salvataggio). */
  invalidateSettings(): void {
    this.generation_++
    this.settings_ = null
    this.settingsInFlight_ = null
  }

  /** Opzioni effettive (chiave, sandbox, pagamento automatico, corriere, magazzino, qps). */
  async getOptions(): Promise<Readonly<CjRuntimeOptions>> {
    return toCjRuntimeOptions((await this.getSettings()).values)
  }

  /** false finché non c'è una chiave API (Admin o CJ_API_KEY): job e subscriber non fanno nulla. */
  async isConfigured(): Promise<boolean> {
    return !!(await this.getOptions()).apiKey
  }

  private async loadSettings(): Promise<CjSettingsState> {
    const saved: Partial<Record<CjSettingKey, SavedCjValue>> = {}
    const audit: CjSettingAudit = {}
    const appConfig = this.appConfig()
    if (appConfig) {
      const stored = await appConfig.getValues(CJ_SETTINGS_PREFIX)
      for (const key of CJ_SETTING_KEYS) {
        const entry = stored[cjSettingPath(key)]
        if (!entry) continue
        saved[key] = { value: entry.value, ...(entry.error ? { error: entry.error } : {}) }
        audit[key] = { updated_at: entry.updated_at, updated_by: entry.updated_by }
      }
    }
    return { ...resolveCjSettings(saved, this.env_), audit }
  }

  /** Modulo appConfig (dipendenza dichiarata in medusa-config.ts); assente = solo .env. */
  private appConfig(): AppConfigModuleService | null {
    try {
      return (this.container_[APP_CONFIG_MODULE] as AppConfigModuleService | undefined) ?? null
    } catch {
      return null
    }
  }

  // ------------------------------------------------------------ prezzi

  /**
   * Regole di prezzo: quelle salvate dall'Admin, altrimenti le CJ_PRICE_* del .env.
   * Sempre complete e valide (normalizzate).
   */
  async getPricingSettings(): Promise<PricingSettings> {
    const fallback = pricingSettingsFromEnv(process.env)
    const [row] = await this.listCjPricingSettings({}, { take: 1, order: { created_at: "DESC" } })
    return row ? normalizePricingSettings(row.settings as Partial<PricingSettings>, fallback) : fallback
  }

  /** Salva le regole (aggiorna la riga esistente o la crea) e restituisce quelle normalizzate. */
  async savePricingSettings(input: Partial<PricingSettings>): Promise<PricingSettings> {
    const settings = normalizePricingSettings(input, await this.getPricingSettings())
    const [row] = await this.listCjPricingSettings({}, { take: 1, order: { created_at: "DESC" } })
    if (row) {
      await this.updateCjPricingSettings({ id: row.id, settings: settings as unknown as Record<string, unknown> })
    } else {
      await this.createCjPricingSettings({ settings: settings as unknown as Record<string, unknown> })
    }
    return settings
  }

  // ------------------------------------------------------------ client

  /**
   * Client CJ con le impostazioni correnti e il token salvato nel database (condiviso
   * tra istanze). Si ricrea quando cambiano chiave, sandbox o richieste al secondo.
   */
  async getClient(): Promise<CjClient> {
    const options = await this.getOptions()
    if (!options.apiKey) throw new Error(CJ_NOT_CONFIGURED_ERROR)

    const fingerprint = secretFingerprint(options.apiKey)
    const signature = `${fingerprint}|${options.qps}|${options.sandbox}`
    if (this.client_?.signature !== signature) {
      this.client_ = {
        signature,
        client: new CjClient({
          apiKey: options.apiKey,
          qps: options.qps,
          // Le righe senza impronta (create prima di questa versione) appartengono alla chiave del .env.
          tokenStore: fingerprintTokenStore(this.tokenRepository(), fingerprint, {
            adoptLegacy: options.apiKey === this.env_.api_key,
          }),
        }),
      }
    }
    return this.client_.client
  }

  private tokenRepository() {
    return {
      findByFingerprint: async (fingerprint: string | null): Promise<CjTokenRow | null> => {
        const [row] = await this.listCjTokens({ key_fingerprint: fingerprint }, { take: 1, order: { created_at: "DESC" } })
        return (row as unknown as CjTokenRow | undefined) ?? null
      },
      create: async (data: CjTokenRowData): Promise<void> => {
        await this.createCjTokens(data)
      },
      update: async (id: string, data: CjTokenRowData): Promise<void> => {
        await this.updateCjTokens({ id, ...data })
      },
    }
  }
}

export default CjDropshippingModuleService
