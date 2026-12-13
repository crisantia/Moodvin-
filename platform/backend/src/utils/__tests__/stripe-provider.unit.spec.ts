import type { StoredConfigValue } from "../../modules/app-config"
import StripeProviderService from "@medusajs/payment-stripe/dist/services/stripe-provider"
import type Stripe from "stripe"
import {
  CONFIGURABLE_STRIPE_SERVICES,
  ConfigurableStripeProviderService,
  STRIPE_NOT_CONFIGURED_MESSAGE,
  STRIPE_PROVIDER_DEFAULT_API_VERSION,
  STRIPE_WEBHOOK_NOT_CONFIGURED_MESSAGE,
  type ConfigurableStripeOptions,
} from "../../modules/stripe-configurable"
import providerModule from "../../modules/stripe-configurable"
import { fakeStripeKey } from "../../../integration-tests/utils/fake-stripe-keys"

/**
 * Provider Stripe configurabile: nessuna chiamata di rete. Il client Stripe è
 * sostituito da un finto che registra le chiamate e con quale chiave è stato creato.
 */

const SK_ENV = fakeStripeKey("sk_test", "51FakeEnvKeyForUnitTests0000env1")
const SK_ADMIN = fakeStripeKey("sk_test", "51FakeAdminKeyForUnitTests00adm1")
const SK_ADMIN_2 = fakeStripeKey("sk_live", "51FakeAdminKeyForUnitTests00adm2")
const WHSEC = fakeStripeKey("whsec", "FakeWebhookSecret000000abcd")

class FakeAppConfig {
  rows: Record<string, StoredConfigValue> = {}
  revision = 0
  set(path: string, value: unknown) {
    if (value === null) delete this.rows[path]
    else this.rows[path] = { path, value, is_secret: false, scope: "default", updated_by: "u", updated_at: new Date() }
    this.revision++
  }
  async getValues(prefix: string) {
    return Object.fromEntries(Object.entries(this.rows).filter(([p]) => p.startsWith(prefix)))
  }
  getRevision() {
    return this.revision
  }
}

type FakeClient = {
  key: string
  paymentIntents: { create: jest.Mock; retrieve: jest.Mock }
  webhooks: { constructEvent: jest.Mock }
}

class TestProvider extends ConfigurableStripeProviderService {
  clients: FakeClient[] = []
  protected createStripeClient_(secretKey: string): Stripe {
    const client: FakeClient = {
      key: secretKey,
      paymentIntents: {
        create: jest.fn(async () => ({ id: "pi_test_1", status: "requires_payment_method", client_secret: "secret" })),
        retrieve: jest.fn(async () => ({ id: "pi_test_1", status: "succeeded", amount: 1000, currency: "eur" })),
      },
      webhooks: {
        constructEvent: jest.fn(() => ({ type: "payment_intent.created", data: { object: { id: "pi_test_1" } } })),
      },
    }
    this.clients.push(client)
    return client as unknown as Stripe
  }
  get currentClient(): FakeClient {
    return this.stripe_ as unknown as FakeClient
  }
  get currentOptions() {
    return this.options_
  }
}

const make = (options: ConfigurableStripeOptions = {}, appConfig: FakeAppConfig | null = new FakeAppConfig()) => {
  const logger = { warn: jest.fn() }
  const cradle: Record<string, unknown> = { logger, ...(appConfig ? { appConfig } : {}) }
  return { provider: new TestProvider(cradle, options), appConfig, logger }
}

const initiate = (provider: TestProvider) =>
  provider.initiatePayment({ amount: 10, currency_code: "eur", data: { session_id: "payses_1" }, context: {} })

describe("registrazione", () => {
  it("stessi identificatori del pacchetto ufficiale (id pp_stripe_stripe, webhook stripe_stripe)", () => {
    expect(ConfigurableStripeProviderService.identifier).toBe(StripeProviderService.identifier)
    expect(ConfigurableStripeProviderService.identifier).toBe("stripe")
    expect(CONFIGURABLE_STRIPE_SERVICES.map((s) => s.identifier).sort()).toEqual(
      [
        "stripe",
        "stripe-bancontact",
        "stripe-blik",
        "stripe-giropay",
        "stripe-ideal",
        "stripe-oxxo",
        "stripe-promptpay",
        "stripe-przelewy24",
      ].sort()
    )
    expect(providerModule.services).toHaveLength(8)
    expect(ConfigurableStripeProviderService.name).toBe("ConfigurableStripeProviderService")
  })

  it("si registra anche senza chiave (validateOptions non fallisce)", () => {
    expect(() => ConfigurableStripeProviderService.validateOptions({})).not.toThrow()
    expect(() => ConfigurableStripeProviderService.validateOptions({ apiKey: SK_ENV })).not.toThrow()
  })

  it("il client del costruttore usa la stessa versione API che usiamo per ricrearlo", () => {
    // Provider vero (client Stripe reale, nessuna chiamata): controlla che la costante resti allineata al pacchetto ufficiale.
    const real = new ConfigurableStripeProviderService({}, { apiKey: SK_ENV }) as unknown as {
      stripe_: { getApiField: (key: string) => unknown }
    }
    expect(real.stripe_.getApiField("version")).toBe(STRIPE_PROVIDER_DEFAULT_API_VERSION)
  })
})

describe("senza configurazione", () => {
  it("le operazioni falliscono con un errore chiaro e non creano client Stripe", async () => {
    const { provider } = make()
    await expect(initiate(provider)).rejects.toThrow(STRIPE_NOT_CONFIGURED_MESSAGE)
    await expect(provider.retrievePayment({ data: { id: "pi_1" } })).rejects.toThrow(STRIPE_NOT_CONFIGURED_MESSAGE)
    await expect(provider.getWebhookActionAndData({ data: {}, rawData: "", headers: {} })).rejects.toThrow(
      STRIPE_NOT_CONFIGURED_MESSAGE
    )
    expect(provider.clients).toHaveLength(0)
  })
})

describe("risoluzione a runtime", () => {
  it("setup solo .env: usa la chiave del .env, un solo client per più operazioni", async () => {
    const { provider } = make({ apiKey: SK_ENV, webhookSecret: WHSEC, automaticPaymentMethods: true })
    await initiate(provider)
    await provider.retrievePayment({ data: { id: "pi_test_1" } })
    expect(provider.clients.map((c) => c.key)).toEqual([SK_ENV])
    expect(provider.currentOptions.apiKey).toBe(SK_ENV)
    expect(provider.currentClient.paymentIntents.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 1000, currency: "eur", automatic_payment_methods: { enabled: true } }),
      expect.anything()
    )
  })

  it("funziona anche senza il modulo appConfig nel container (solo .env)", async () => {
    const { provider } = make({ apiKey: SK_ENV }, null)
    await initiate(provider)
    expect(provider.clients.map((c) => c.key)).toEqual([SK_ENV])
  })

  it("chiave salvata nell'Admin: vince sul .env e il client si ricrea senza riavvio", async () => {
    const { provider, appConfig } = make({ apiKey: SK_ENV })
    await initiate(provider)
    const envClient = provider.currentClient

    appConfig!.set("stripe/secret_key", SK_ADMIN)
    await initiate(provider)
    expect(provider.clients.map((c) => c.key)).toEqual([SK_ENV, SK_ADMIN])
    expect(provider.currentClient.key).toBe(SK_ADMIN)
    expect(envClient.paymentIntents.create).toHaveBeenCalledTimes(1)
    expect(provider.currentClient.paymentIntents.create).toHaveBeenCalledTimes(1)

    // Stessa chiave: nessun client nuovo.
    appConfig!.set("stripe/automatic_payment_methods", false)
    await initiate(provider)
    expect(provider.clients).toHaveLength(2)

    // Chiave cambiata di nuovo, poi ripristinata: si torna al .env.
    appConfig!.set("stripe/secret_key", SK_ADMIN_2)
    await initiate(provider)
    appConfig!.set("stripe/secret_key", null)
    await initiate(provider)
    expect(provider.clients.map((c) => c.key)).toEqual([SK_ENV, SK_ADMIN, SK_ADMIN_2, SK_ENV])
  })

  it("metodi automatici dall'Admin: spenti = nessun automatic_payment_methods (solo carta)", async () => {
    const { provider, appConfig } = make({ apiKey: SK_ENV, automaticPaymentMethods: true })
    appConfig!.set("stripe/automatic_payment_methods", false)
    await initiate(provider)
    const [params] = provider.currentClient.paymentIntents.create.mock.calls[0]
    expect(params.automatic_payment_methods).toBeUndefined()
  })

  it("chiave tolta dall'Admin e nessun .env: le operazioni tornano a fallire con l'errore chiaro", async () => {
    const { provider, appConfig } = make()
    appConfig!.set("stripe/secret_key", SK_ADMIN)
    await initiate(provider)
    appConfig!.set("stripe/secret_key", null)
    await expect(initiate(provider)).rejects.toThrow(STRIPE_NOT_CONFIGURED_MESSAGE)
  })

  it("le varianti (ideal, bancontact…) hanno ciascuna le proprie opzioni", async () => {
    const options = { apiKey: SK_ENV }
    const [Bancontact] = CONFIGURABLE_STRIPE_SERVICES
    new Bancontact({}, options)
    // L'oggetto delle opzioni di medusa-config.ts non viene modificato.
    expect(options).toEqual({ apiKey: SK_ENV })
  })
})

describe("webhook", () => {
  const payload = { data: {}, rawData: "{}", headers: { "stripe-signature": "t=1,v1=abc" } }

  it("senza segreto di firma: rifiutato con un messaggio chiaro e un avviso nei log", async () => {
    const { provider, logger } = make({ apiKey: SK_ENV })
    await expect(provider.getWebhookActionAndData(payload)).rejects.toThrow(STRIPE_WEBHOOK_NOT_CONFIGURED_MESSAGE)
    expect(logger.warn).toHaveBeenCalledWith(STRIPE_WEBHOOK_NOT_CONFIGURED_MESSAGE)
    expect(provider.currentClient.webhooks.constructEvent).not.toHaveBeenCalled()
  })

  it("segreto salvato nell'Admin: la firma si verifica con quello", async () => {
    const { provider, appConfig } = make({ apiKey: SK_ENV, webhookSecret: fakeStripeKey("whsec", "FromEnvSecret00000000env") })
    appConfig!.set("stripe/webhook_secret", WHSEC)
    await provider.getWebhookActionAndData(payload)
    expect(provider.currentClient.webhooks.constructEvent).toHaveBeenCalledWith("{}", "t=1,v1=abc", WHSEC)
  })
})
