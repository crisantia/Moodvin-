import { MedusaService } from "@medusajs/framework/utils"
import { CjClient, type CjTokenStore, type StoredCjToken } from "./lib/client"
import { CjCategoryPricingRule, CjOrder, CjPricingSettings, CjProduct, CjToken, CjVariant, CjWebhookEvent } from "./models"
import { normalizePricingSettings, pricingSettingsFromEnv, type PricingSettings } from "../../utils/cj/pricing"
import type { CjModuleOptions } from "./types"

type InjectedDependencies = Record<string, unknown>

/**
 * Modulo CJdropshipping: dati dell'integrazione (prodotti, varianti, ordini,
 * token, eventi webhook) + client dell'API CJ.
 * La logica di business sta nei workflow (src/workflows/cj), non qui.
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
  protected readonly options_: CjModuleOptions
  private client_: CjClient | null = null

  constructor(container: InjectedDependencies, options: CjModuleOptions) {
    // eslint-disable-next-line prefer-rest-params
    super(...arguments)
    this.options_ = {
      qps: 1,
      sandbox: false,
      autoPay: false,
      defaultFromCountry: "CN",
      ...options,
    }
  }

  /** false finché CJ_API_KEY non è impostata: job e subscriber non fanno nulla. */
  isConfigured(): boolean {
    return !!this.options_.apiKey
  }

  getOptions(): Readonly<CjModuleOptions> {
    return this.options_
  }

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

  /** Client CJ con il token salvato nel database del modulo (condiviso tra istanze). */
  getClient(): CjClient {
    if (!this.isConfigured()) {
      throw new Error("CJdropshipping non configurato: imposta CJ_API_KEY nel .env del backend")
    }
    this.client_ ??= new CjClient({
      apiKey: this.options_.apiKey,
      qps: this.options_.qps,
      tokenStore: this.tokenStore(),
    })
    return this.client_
  }

  private tokenStore(): CjTokenStore {
    return {
      get: async () => {
        const [row] = await this.listCjTokens({}, { take: 1, order: { created_at: "DESC" } })
        if (!row) return null
        return {
          openId: row.open_id ?? null,
          accessToken: row.access_token,
          accessTokenExpiresAt: new Date(row.access_token_expires_at),
          refreshToken: row.refresh_token,
          refreshTokenExpiresAt: new Date(row.refresh_token_expires_at),
        }
      },
      save: async (token: StoredCjToken) => {
        const data = {
          open_id: token.openId,
          access_token: token.accessToken,
          access_token_expires_at: token.accessTokenExpiresAt,
          refresh_token: token.refreshToken,
          refresh_token_expires_at: token.refreshTokenExpiresAt,
        }
        const [row] = await this.listCjTokens({}, { take: 1, order: { created_at: "DESC" } })
        if (row) {
          await this.updateCjTokens({ id: row.id, ...data })
        } else {
          await this.createCjTokens(data)
        }
      },
    }
  }
}

export default CjDropshippingModuleService
