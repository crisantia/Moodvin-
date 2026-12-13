import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  CreateAccountHolderInput,
  CreateAccountHolderOutput,
  DeleteAccountHolderInput,
  DeleteAccountHolderOutput,
  DeletePaymentInput,
  DeletePaymentMethodInput,
  DeletePaymentMethodOutput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ListPaymentMethodsInput,
  ListPaymentMethodsOutput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  SavePaymentMethodInput,
  SavePaymentMethodOutput,
  UpdateAccountHolderInput,
  UpdateAccountHolderOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import StripeBancontactService from "@medusajs/payment-stripe/dist/services/stripe-bancontact"
import StripeBlikService from "@medusajs/payment-stripe/dist/services/stripe-blik"
import StripeGiropayService from "@medusajs/payment-stripe/dist/services/stripe-giropay"
import StripeIdealService from "@medusajs/payment-stripe/dist/services/stripe-ideal"
import OxxoProviderService from "@medusajs/payment-stripe/dist/services/stripe-oxxo"
import StripePromptpayService from "@medusajs/payment-stripe/dist/services/stripe-promptpay"
import StripeProviderService from "@medusajs/payment-stripe/dist/services/stripe-provider"
import StripePrzelewy24Service from "@medusajs/payment-stripe/dist/services/stripe-przelewy24"
import type { StripeOptions } from "@medusajs/payment-stripe/dist/types"
import Stripe from "stripe"
import { APP_CONFIG_MODULE } from "../app-config"
import { stripeEnvFromProviderOptions, type StripeSettings } from "../../utils/stripe/settings"
import { type StripeSettingsReader, StripeSettingsSource } from "../../utils/stripe/settings-source"

/**
 * Provider Stripe con chiavi modificabili dall'Admin (docs/adr/0007-stripe-configurabile-da-admin.md).
 *
 * Estende i servizi ufficiali di @medusajs/payment-stripe senza toccarne il codice:
 * stessi identificatori ("stripe", "stripe-ideal"…), quindi con id "stripe" in
 * medusa-config.ts gli id restano pp_stripe_stripe, pp_stripe-ideal_stripe… e il
 * webhook /hooks/payment/stripe_stripe.
 *
 * Il servizio ufficiale crea il client Stripe una volta nel costruttore e lo usa in
 * modo sincrono (this.stripe_, this.options_). Qui, prima di ogni operazione,
 * si risolvono le impostazioni (Admin > .env, cache di 30 s invalidata subito dal
 * salvataggio sulla stessa istanza) e, se la chiave segreta è cambiata, si ricrea
 * il client; poi si chiama il metodo originale. Senza chiave l'operazione fallisce
 * con un errore chiaro invece di arrivare a Stripe.
 */

/** Versione API del provider ufficiale 2.23.1 (DEFAULT_STRIPE_API_VERSION, non esportata). */
export const STRIPE_PROVIDER_DEFAULT_API_VERSION = "2024-04-10"

/** Segnaposto per il costruttore ufficiale quando non c'è ancora una chiave: non viene mai usato per chiamare Stripe. */
const UNCONFIGURED_KEY = "sk_unconfigured"

export const STRIPE_NOT_CONFIGURED_MESSAGE =
  "Stripe non è configurato: inserisci la chiave segreta in Admin → Impostazioni → Stripe (o STRIPE_API_KEY nel .env del server)."

export const STRIPE_WEBHOOK_NOT_CONFIGURED_MESSAGE =
  "Webhook Stripe rifiutato: manca il segreto di firma (whsec_…). Impostalo in Admin → Impostazioni → Stripe o in STRIPE_WEBHOOK_SECRET."

/** Opzioni ammesse: quelle ufficiali (apiKey facoltativa) più la chiave pubblicabile del livello ".env". */
export type ConfigurableStripeOptions = Partial<StripeOptions> & { publishableKey?: string }

type Cradle = Record<string, unknown>
type Logger = { warn: (message: string) => void }

// Costruttore di un servizio Stripe ufficiale. Le classi mixin di TypeScript
// richiedono un costruttore con `...args: any[]`: è l'unico `any` del modulo.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type StripeServiceConstructor = new (...args: any[]) => StripeProviderService

/** Aggiunge la risoluzione a runtime delle impostazioni a un servizio Stripe ufficiale. */
export function withRuntimeSettings<TBase extends StripeServiceConstructor>(Base: TBase) {
  const Configurable = class extends Base {
    /** Senza chiave il provider si registra comunque, così si può attivare sulle regioni. */
    static validateOptions(options: ConfigurableStripeOptions = {}): void {
      if (options.apiKey !== undefined && typeof options.apiKey !== "string") {
        throw new Error("Stripe: l'opzione `apiKey` deve essere una stringa")
      }
    }

    protected readonly settingsSource_: StripeSettingsSource
    /** Chiave con cui è stato creato this.stripe_ (null = client segnaposto del costruttore). */
    protected activeSecretKey_: string | null = null

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    constructor(...args: any[]) {
      const [cradle, options = {}] = args as [Cradle, ConfigurableStripeOptions | undefined]
      // Copia: le varianti (ideal, bancontact…) ricevono lo stesso oggetto di opzioni.
      super(cradle, { ...options, apiKey: options.apiKey || UNCONFIGURED_KEY })
      const env = stripeEnvFromProviderOptions(options)
      this.settingsSource_ = new StripeSettingsSource(() => this.appConfig_(), env)
    }

    /** Impostazioni effettive ora (per test e diagnostica). */
    async getRuntimeSettings(): Promise<StripeSettings> {
      return (await this.settingsSource_.get()).values
    }

    /** Dimentica la cache: la prossima operazione rilegge le impostazioni. */
    invalidateRuntimeSettings(): void {
      this.settingsSource_.invalidate()
    }

    /**
     * Prima di ogni operazione: impostazioni aggiornate, client Stripe ricreato se
     * la chiave è cambiata, opzioni (webhook, metodi automatici) allineate.
     */
    protected async ensureStripe_(): Promise<void> {
      const settings = await this.getRuntimeSettings()
      if (!settings.secret_key) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, STRIPE_NOT_CONFIGURED_MESSAGE)
      }
      if (this.activeSecretKey_ !== settings.secret_key) {
        this.stripe_ = this.createStripeClient_(settings.secret_key)
        this.activeSecretKey_ = settings.secret_key
      }
      this.options_.apiKey = settings.secret_key
      // Il servizio ufficiale dichiara webhookSecret come stringa; senza segreto la verifica fallisce (vedi getWebhookActionAndData).
      this.options_.webhookSecret = settings.webhook_secret
      this.options_.automaticPaymentMethods = settings.automatic_payment_methods
    }

    /** Stesso client che crea il servizio ufficiale nel costruttore. */
    protected createStripeClient_(secretKey: string): Stripe {
      const apiVersion = (this.options_.apiVersion ?? STRIPE_PROVIDER_DEFAULT_API_VERSION) as Stripe.LatestApiVersion
      return new Stripe(secretKey, { apiVersion })
    }

    /** Modulo appConfig (dipendenza del modulo Payment in medusa-config.ts); assente = solo .env. */
    protected appConfig_(): StripeSettingsReader | null {
      try {
        return (this.container_[APP_CONFIG_MODULE] as StripeSettingsReader | undefined) ?? null
      } catch {
        return null
      }
    }

    protected logger_(): Logger | null {
      try {
        return (this.container_.logger as Logger | undefined) ?? null
      } catch {
        return null
      }
    }

    async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
      await this.ensureStripe_()
      return super.getPaymentStatus(input)
    }

    async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
      await this.ensureStripe_()
      return super.initiatePayment(input)
    }

    async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
      await this.ensureStripe_()
      return super.authorizePayment(input)
    }

    async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
      await this.ensureStripe_()
      return super.cancelPayment(input)
    }

    async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
      await this.ensureStripe_()
      return super.capturePayment(input)
    }

    async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
      await this.ensureStripe_()
      return super.deletePayment(input)
    }

    async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
      await this.ensureStripe_()
      return super.refundPayment(input)
    }

    async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
      await this.ensureStripe_()
      return super.retrievePayment(input)
    }

    async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
      await this.ensureStripe_()
      return super.updatePayment(input)
    }

    async createAccountHolder(input: CreateAccountHolderInput): Promise<CreateAccountHolderOutput> {
      await this.ensureStripe_()
      return super.createAccountHolder(input)
    }

    async updateAccountHolder(input: UpdateAccountHolderInput): Promise<UpdateAccountHolderOutput> {
      await this.ensureStripe_()
      return super.updateAccountHolder(input)
    }

    async deleteAccountHolder(input: DeleteAccountHolderInput): Promise<DeleteAccountHolderOutput> {
      await this.ensureStripe_()
      return super.deleteAccountHolder(input)
    }

    async listPaymentMethods(input: ListPaymentMethodsInput): Promise<ListPaymentMethodsOutput> {
      await this.ensureStripe_()
      return super.listPaymentMethods(input)
    }

    async savePaymentMethod(input: SavePaymentMethodInput): Promise<SavePaymentMethodOutput> {
      await this.ensureStripe_()
      return super.savePaymentMethod(input)
    }

    async deletePaymentMethod(input: DeletePaymentMethodInput): Promise<DeletePaymentMethodOutput> {
      await this.ensureStripe_()
      return super.deletePaymentMethod(input)
    }

    /** Webhook: chiave e segreto di firma attuali; senza segreto si rifiuta con un messaggio chiaro. */
    async getWebhookActionAndData(webhookData: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
      await this.ensureStripe_()
      if (!this.options_.webhookSecret) {
        this.logger_()?.warn(STRIPE_WEBHOOK_NOT_CONFIGURED_MESSAGE)
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, STRIPE_WEBHOOK_NOT_CONFIGURED_MESSAGE)
      }
      return super.getWebhookActionAndData(webhookData)
    }
  }
  // Nome leggibile nei log (es. ConfigurableStripeProviderService).
  Object.defineProperty(Configurable, "name", { value: `Configurable${Base.name}` })
  return Configurable
}

/** Carta + metodi automatici (Klarna, Apple Pay…): pp_stripe_stripe. */
export const ConfigurableStripeProviderService = withRuntimeSettings(StripeProviderService)
export const ConfigurableStripeBancontactService = withRuntimeSettings(StripeBancontactService)
export const ConfigurableStripeBlikService = withRuntimeSettings(StripeBlikService)
export const ConfigurableStripeGiropayService = withRuntimeSettings(StripeGiropayService)
export const ConfigurableStripeIdealService = withRuntimeSettings(StripeIdealService)
export const ConfigurableStripePrzelewy24Service = withRuntimeSettings(StripePrzelewy24Service)
export const ConfigurableStripePromptpayService = withRuntimeSettings(StripePromptpayService)
export const ConfigurableOxxoProviderService = withRuntimeSettings(OxxoProviderService)

/** Tutti i servizi del pacchetto ufficiale, come li registra @medusajs/medusa/payment-stripe. */
export const CONFIGURABLE_STRIPE_SERVICES = [
  ConfigurableStripeBancontactService,
  ConfigurableStripeBlikService,
  ConfigurableStripeGiropayService,
  ConfigurableStripeIdealService,
  ConfigurableStripeProviderService,
  ConfigurableStripePrzelewy24Service,
  ConfigurableStripePromptpayService,
  ConfigurableOxxoProviderService,
]
