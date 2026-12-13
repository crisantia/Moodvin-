import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../../src/modules/app-config"
import { adminHeaders, createAdminUser } from "../../../utils/admin"
import { generatePublishableKey, generateStoreHeaders } from "../../../utils/store"
import { fakeStripeKey } from "../../../utils/fake-stripe-keys"

/**
 * Setup precedente (solo variabili d'ambiente) e SETTINGS_ENCRYPTION_KEY mancante:
 * tutto continua a funzionare come prima; i segreti non si salvano dall'Admin
 * (errore chiaro), le impostazioni non segrete sì.
 */
const SK_ENV = fakeStripeKey("sk_test", "51FakeEnvKeyIntegration000000env1")
const WHSEC_ENV = fakeStripeKey("whsec", "FakeEnvWebhookSecret0000000env")
const PK_TEST = fakeStripeKey("pk_test", "51FakePublishableIntegration0pk01")
const PK_LIVE = fakeStripeKey("pk_live", "51FakePublishableIntegration0pk02")

process.env.JWT_SECRET = "supersecret"
// " " = non impostata (il codice fa trim); vedi stripe-settings.spec.ts.
process.env.SETTINGS_ENCRYPTION_KEY = " "
process.env.STRIPE_API_KEY = SK_ENV
process.env.STRIPE_WEBHOOK_SECRET = WHSEC_ENV
process.env.STRIPE_PUBLISHABLE_KEY = " "
process.env.STRIPE_AUTOMATIC_PAYMENT_METHODS = "false"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  env: { JWT_SECRET: "supersecret" },
  testSuite: ({ api, getContainer }) => {
    beforeEach(async () => {
      await createAdminUser(adminHeaders, getContainer())
    })

    const post = (body: unknown) => api.post("/admin/stripe/settings", body, adminHeaders).catch((e) => e.response)
    const rows = () =>
      getContainer().resolve<AppConfigModuleService>(APP_CONFIG_MODULE).listConfigEntries({ path: { $like: "stripe/%" } })

    it("valori del .env, mascherati; cifratura non disponibile", async () => {
      const res = await api.get("/admin/stripe/settings", adminHeaders)
      expect(res.data.encryption_available).toBe(false)
      expect(res.data.settings).toMatchObject({
        secret_key: { set: true, masked: "sk_test_••••env1", source: "env", mode: "test" },
        webhook_secret: { set: true, source: "env" },
        automatic_payment_methods: { value: false, source: "env" },
      })
      expect(res.data.status).toEqual({ enabled: true, mode: "test", issues: [] })
      expect(JSON.stringify(res.data)).not.toContain(SK_ENV)
      expect(JSON.stringify(res.data)).not.toContain(WHSEC_ENV)
    })

    it("negozio: Stripe attivo con la chiave del .env, chiave pubblicabile dallo storefront (null)", async () => {
      const headers = generateStoreHeaders({ publishableKey: await generatePublishableKey(getContainer()) })
      const res = await api.get("/store/payment-config", headers)
      expect(res.data).toEqual({ stripe: { enabled: true, publishable_key: null, mode: "test" }, payment_badges: null })
    })

    it("salvare un segreto senza SETTINGS_ENCRYPTION_KEY: 400 chiaro e nulla scritto (nemmeno gli altri campi)", async () => {
      const res = await post({ webhook_secret: fakeStripeKey("whsec", "NewSecret00000000000new1"), payment_badges: ["visa"] })
      expect(res.status).toBe(400)
      expect(res.data.message).toMatch(/SETTINGS_ENCRYPTION_KEY/)
      expect(await rows()).toHaveLength(0)
    })

    it("le impostazioni non segrete si salvano; la coerenza si controlla anche con la chiave del .env", async () => {
      const ok = await post({ publishable_key: PK_TEST, payment_badges: ["visa", "klarna"] })
      expect(ok.status).toBe(200)
      expect(ok.data.settings).toMatchObject({
        publishable_key: { value: PK_TEST, source: "admin" },
        secret_key: { source: "env" },
      })
      const mismatch = await post({ publishable_key: PK_LIVE })
      expect(mismatch.status).toBe(400)
      expect(mismatch.data.message).toMatch(/TEST.*LIVE/)
    })
  },
})
