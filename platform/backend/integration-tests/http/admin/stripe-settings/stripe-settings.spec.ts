import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { randomBytes } from "crypto"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../../src/modules/app-config"
import { updateStripeSettingsWorkflow } from "../../../../src/workflows/stripe/workflows/update-stripe-settings"
import { adminHeaders, createAdminUser } from "../../../utils/admin"
import { generatePublishableKey, generateStoreHeaders } from "../../../utils/store"
import { fakeStripeKey } from "../../../utils/fake-stripe-keys"

/**
 * Impostazioni Stripe dall'Admin (docs/adr/0007-stripe-configurabile-da-admin.md).
 * Le variabili vanno impostate prima che il runner carichi medusa-config.ts.
 * Nessuna chiamata vera a Stripe: fetch verso api.stripe.com è sostituito e accetta
 * solo letture dell'account; qualunque altra chiamata (pagamenti…) fa fallire il test.
 */
process.env.JWT_SECRET = "supersecret"
process.env.SETTINGS_ENCRYPTION_KEY = randomBytes(32).toString("base64")
// " " = non impostata (il codice fa trim). Non "" né delete: loadEnv di medusa-config.ts
// rimetterebbe i valori del .env locale.
for (const name of ["STRIPE_API_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PUBLISHABLE_KEY", "STRIPE_AUTOMATIC_PAYMENT_METHODS"]) {
  process.env[name] = " "
}
process.env.MEDUSA_BACKEND_URL = "https://api.zampilo.test"

jest.setTimeout(120 * 1000)

const STRIPE_HOST = "https://api.stripe.com"
// Chiavi finte con il formato giusto (non sono chiavi Stripe vere).
const SK_TEST = fakeStripeKey("sk_test", "51FakeGoodKeyIntegration0000004242")
const SK_TEST_BAD = fakeStripeKey("sk_test", "51FakeBadKeyIntegration00000bad1")
const SK_LIVE = fakeStripeKey("sk_live", "51FakeLiveKeyIntegration000009999")
const PK_TEST = fakeStripeKey("pk_test", "51FakePublishableIntegration0pk01")
const PK_LIVE = fakeStripeKey("pk_live", "51FakePublishableIntegration0pk02")
const WHSEC = fakeStripeKey("whsec", "FakeWebhookSecretIntegration00abcd")
const SECRETS = [SK_TEST, SK_TEST_BAD, SK_LIVE, WHSEC]

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Request-Id": "req_test" } })

const expectNoSecrets = (data: unknown) => {
  const text = JSON.stringify(data)
  for (const secret of SECRETS) expect(text).not.toContain(secret)
  expect(text).not.toContain("FakeGoodKey")
}

medusaIntegrationTestRunner({
  env: { JWT_SECRET: "supersecret" },
  testSuite: ({ api, getContainer }) => {
    const realFetch = globalThis.fetch
    const stripeCalls: { method: string; path: string; auth: string | null }[] = []
    let container: MedusaContainer
    let userId: string

    beforeAll(() => {
      jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
        if (!url.startsWith(STRIPE_HOST)) return realFetch(input, init)
        const path = new URL(url).pathname
        const headers = new Headers(init?.headers)
        const auth = headers.get("authorization")
        stripeCalls.push({ method: init?.method ?? "GET", path, auth })
        // Solo letture dell'account: nessun pagamento, mai.
        if ((init?.method ?? "GET") !== "GET" || path !== "/v1/account") {
          throw new Error(`Chiamata Stripe non prevista nei test: ${init?.method} ${path}`)
        }
        if (auth !== `Bearer ${SK_TEST}`) {
          return json(401, { error: { type: "invalid_request_error", message: "Invalid API Key provided: sk_test_****bad1" } })
        }
        return json(200, {
          id: "acct_test_123",
          object: "account",
          country: "IT",
          charges_enabled: true,
          settings: { dashboard: { display_name: "Zampilo Test" } },
        })
      })
    })

    afterAll(() => jest.restoreAllMocks())

    beforeEach(async () => {
      container = getContainer()
      const { user } = await createAdminUser(adminHeaders, container)
      userId = user.id
      stripeCalls.length = 0
    })

    const appConfig = () => container.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
    const stripeRows = () => appConfig().listConfigEntries({ path: { $like: "stripe/%" } }, { order: { path: "ASC" } })
    const post = (path: string, body: unknown) => api.post(path, body, adminHeaders).catch((e) => e.response)
    const getSettings = async () => (await api.get("/admin/stripe/settings", adminHeaders)).data

    describe("GET /admin/stripe/settings", () => {
      it("senza nulla salvato: Stripe non configurato, webhook ed eventi da copiare", async () => {
        const data = await getSettings()
        expect(data.encryption_available).toBe(true)
        expect(data.settings).toMatchObject({
          secret_key: { set: false, masked: null, mode: null, source: "default" },
          webhook_secret: { set: false, masked: null },
          publishable_key: { value: null },
          automatic_payment_methods: { value: true, source: "default" },
          payment_badges: { value: null, source: "default" },
        })
        expect(data.status).toMatchObject({ enabled: false, mode: null })
        expect(data.version).toMatch(/^[0-9a-f]{16}$/)
        expect(data.webhook).toEqual({
          url: "https://api.zampilo.test/hooks/payment/stripe_stripe",
          events: [
            "payment_intent.succeeded",
            "payment_intent.payment_failed",
            "payment_intent.amount_capturable_updated",
            "payment_intent.canceled",
            "payment_intent.partially_funded",
          ],
        })
        expect(data.history).toEqual([])
      })

      it("richiede l'autenticazione Admin (anche POST e test-connection)", async () => {
        expect((await api.get("/admin/stripe/settings").catch((e) => e.response)).status).toBe(401)
        expect((await api.post("/admin/stripe/settings", { secret_key: SK_TEST }).catch((e) => e.response)).status).toBe(401)
        expect((await api.post("/admin/stripe/settings/test-connection", {}).catch((e) => e.response)).status).toBe(401)
        expect(await stripeRows()).toHaveLength(0)
      })
    })

    describe("POST /admin/stripe/settings", () => {
      it.each([
        [{ secret_key: PK_TEST }],
        [{ secret_key: "sk_prod_51FakeKeyIntegration000000" }],
        [{ publishable_key: SK_TEST }],
        [{ webhook_secret: "secret_without_prefix_000000" }],
        [{ automatic_payment_methods: "false" }],
        [{ payment_badges: ["bitcoin"] }],
        [{ unknown_field: true }],
        [{}],
        [{ secret_key: SK_TEST, reset: ["secret_key"] }],
      ])("rifiuta corpi non validi senza scrivere nulla: %j", async (body) => {
        const res = await post("/admin/stripe/settings", body)
        expect(res.status).toBe(400)
        expect(res.data.type).toBe("invalid_data")
        expect(await stripeRows()).toHaveLength(0)
      })

      it("salva tutto insieme: segreti cifrati e mascherati, autore e storico, mai valori in risposta", async () => {
        const res = await post("/admin/stripe/settings", {
          secret_key: SK_TEST,
          publishable_key: PK_TEST,
          webhook_secret: WHSEC,
          automatic_payment_methods: false,
          payment_badges: ["klarna", "visa"],
        })
        expect(res.status).toBe(200)
        expect(res.data.changed.sort()).toEqual(
          ["automatic_payment_methods", "payment_badges", "publishable_key", "secret_key", "webhook_secret"].sort()
        )
        expectNoSecrets(res.data)
        expect(res.data.settings).toMatchObject({
          secret_key: { set: true, masked: "sk_test_••••4242", mode: "test", source: "admin", updated_by: userId },
          webhook_secret: { set: true, masked: "whsec_••••abcd", source: "admin" },
          publishable_key: { value: PK_TEST, mode: "test", source: "admin" },
          automatic_payment_methods: { value: false, source: "admin" },
          payment_badges: { value: ["visa", "klarna"], source: "admin" },
        })
        expect(res.data.status).toEqual({ enabled: true, mode: "test", issues: [] })

        // Nel database: segreti cifrati, mai in chiaro; autore su ogni riga.
        const rows = await stripeRows()
        expect(rows).toHaveLength(5)
        for (const path of ["stripe/secret_key", "stripe/webhook_secret"]) {
          const row = rows.find((r) => r.path === path)!
          expect(row.is_secret).toBe(true)
          expect(row.value).toMatch(/^enc:v1:/)
        }
        expectNoSecrets(rows)
        expect(rows.every((r) => r.updated_by === userId)).toBe(true)

        // Storico: chi, quale campo, quando; mai valori.
        expect(res.data.history).toHaveLength(5)
        expect(res.data.history[0]).toEqual({
          key: expect.any(String),
          action: "set",
          actor_id: userId,
          actor: "admin@medusa.js",
          created_at: expect.any(String),
        })
        const log = await appConfig().listConfigAuditLogs({ path: { $like: "stripe/%" } })
        expect(log).toHaveLength(5)
        expectNoSecrets(log)
      })

      it("emette stripe-settings.updated (per la revalidate dello storefront) senza valori", async () => {
        const eventBus = container.resolve(Modules.EVENT_BUS)
        const emit = jest.spyOn(eventBus, "emit")
        await post("/admin/stripe/settings", { secret_key: SK_TEST, payment_badges: ["visa"] })
        const events = emit.mock.calls.flatMap(([messages]) => (Array.isArray(messages) ? messages : [messages]))
        const event = events.find((m) => m.name === "stripe-settings.updated")
        expect(event?.data).toEqual({ changed: ["secret_key", "payment_badges"], actor_id: userId })
        expectNoSecrets(events)
        emit.mockRestore()
      })

      it("chiavi di modalità diverse nello stesso salvataggio: 400 e nulla scritto", async () => {
        const res = await post("/admin/stripe/settings", { secret_key: SK_LIVE, publishable_key: PK_TEST, payment_badges: ["visa"] })
        expect(res.status).toBe(400)
        expect(res.data.message).toMatch(/LIVE.*TEST/)
        expectNoSecrets(res.data)
        expect(await stripeRows()).toHaveLength(0)
      })

      it("chiave pubblicabile LIVE con la segreta TEST già salvata: 400, i valori precedenti restano", async () => {
        await post("/admin/stripe/settings", { secret_key: SK_TEST, publishable_key: PK_TEST })
        const before = await stripeRows()
        const res = await post("/admin/stripe/settings", { publishable_key: PK_LIVE, automatic_payment_methods: false })
        expect(res.status).toBe(400)
        const after = await stripeRows()
        expect(after.map((r) => [r.path, r.value])).toEqual(before.map((r) => [r.path, r.value]))
      })

      it("reset: si torna al .env (qui nessun valore) e lo storico lo registra", async () => {
        await post("/admin/stripe/settings", { secret_key: SK_TEST, webhook_secret: WHSEC })
        const res = await post("/admin/stripe/settings", { reset: ["secret_key", "webhook_secret"] })
        expect(res.status).toBe(200)
        expect(res.data.settings.secret_key).toMatchObject({ set: false, source: "default" })
        expect(res.data.status.enabled).toBe(false)
        expect(await stripeRows()).toHaveLength(0)
        expect(res.data.history.filter((h: { action: string }) => h.action === "reset")).toHaveLength(2)
      })
    })

    describe("visibilità al checkout (badge dell'Admin)", () => {
      it("chiavi salvate ma nessuna regione con Stripe: non visibile e dice cosa manca", async () => {
        expect((await post("/admin/stripe/settings", { secret_key: SK_TEST, publishable_key: PK_TEST })).status).toBe(200)
        const data = await getSettings()
        expect(data.status.enabled).toBe(true)
        expect(data.checkout.visible).toBe(false)
        expect(data.checkout.missing).toEqual([expect.stringMatching(/regione/)])
      })
      it("senza chiave pubblicabile: non visibile anche con la regione", async () => {
        await api.post("/admin/regions", { name: "Europa test", currency_code: "eur", payment_providers: ["pp_stripe_stripe"] }, adminHeaders)
        expect((await post("/admin/stripe/settings", { secret_key: SK_TEST })).status).toBe(200)
        const data = await getSettings()
        expect(data.checkout.visible).toBe(false)
        expect(data.checkout.missing).toEqual([expect.stringMatching(/pubblicabile/)])
      })
      it("chiavi a posto e una regione con Stripe: visibile, con il nome della regione", async () => {
        await api.post("/admin/regions", { name: "Europa test", currency_code: "eur", payment_providers: ["pp_stripe_stripe"] }, adminHeaders)
        await api.post("/admin/regions", { name: "Solo manuale", currency_code: "usd", payment_providers: ["pp_system_default"] }, adminHeaders)
        expect((await post("/admin/stripe/settings", { secret_key: SK_TEST, publishable_key: PK_TEST })).status).toBe(200)
        const data = await getSettings()
        expect(data.checkout).toEqual({ visible: true, missing: [], regions: ["Europa test"] })
        expectNoSecrets(data)
      })
    })

    describe("concorrenza e atomicità", () => {
      it("versione vecchia: 409 e nessun insieme mescolato", async () => {
        const { version } = await getSettings()
        const first = await post("/admin/stripe/settings", { secret_key: SK_TEST, publishable_key: PK_TEST, version })
        expect(first.status).toBe(200)
        const stale = await post("/admin/stripe/settings", { secret_key: SK_LIVE, publishable_key: PK_LIVE, version })
        expect(stale.status).toBe(409)
        const data = await getSettings()
        expect(data.settings.secret_key.masked).toBe("sk_test_••••4242")
        expect(data.settings.publishable_key.value).toBe(PK_TEST)
        expect(data.version).not.toBe(version)
      })

      it("due salvataggi in parallelo con la stessa versione: uno riesce, l'altro 409", async () => {
        const { version } = await getSettings()
        const results = await Promise.all([
          post("/admin/stripe/settings", { secret_key: SK_TEST, publishable_key: PK_TEST, version }),
          post("/admin/stripe/settings", { secret_key: SK_LIVE, publishable_key: PK_LIVE, version }),
        ])
        expect(results.map((r) => r.status).sort()).toEqual([200, 409])
        const data = await getSettings()
        // Le due chiavi vengono sempre dallo stesso salvataggio.
        expect(data.settings.secret_key.mode).toBe(data.settings.publishable_key.mode)
      })

      it("errore a metà di una scrittura: transazione annullata, nessuna riga né storico", async () => {
        await expect(
          appConfig().applyChanges(
            [
              { path: "stripe/publishable_key", value: PK_TEST },
              // JSON.stringify di un BigInt fallisce: la seconda scrittura si rompe dopo la prima.
              { path: "stripe/payment_badges", value: BigInt(1) },
            ],
            { actor_id: userId }
          )
        ).rejects.toThrow()
        expect(await stripeRows()).toHaveLength(0)
        expect(await appConfig().listConfigAuditLogs({ path: { $like: "stripe/%" } })).toHaveLength(0)
      })

      it("se un passo dopo il salvataggio fallisce, la compensazione ripristina i valori precedenti", async () => {
        await post("/admin/stripe/settings", { secret_key: SK_TEST, publishable_key: PK_TEST, payment_badges: ["visa"] })
        const before = await stripeRows()

        const locking = container.resolve(Modules.LOCKING)
        // Il rilascio del lock (passo dopo la scrittura) fallisce una volta.
        const spy = jest.spyOn(locking, "release").mockRejectedValueOnce(new Error("errore simulato"))
        const { errors } = await updateStripeSettingsWorkflow(container).run({
          input: {
            update: { secret_key: SK_LIVE, publishable_key: PK_LIVE, reset: ["payment_badges"] },
            env: {},
            actor_id: "user_other",
          },
          throwOnError: false,
        })
        spy.mockRestore()
        expect(errors.length).toBeGreaterThan(0)

        const after = await stripeRows()
        const pick = (rows: typeof before) => rows.map((r) => ({ path: r.path, value: r.value, updated_by: r.updated_by }))
        expect(pick(after)).toEqual(pick(before))
        const data = await getSettings()
        expect(data.settings).toMatchObject({ secret_key: { masked: "sk_test_••••4242" }, payment_badges: { value: ["visa"] } })
        expect(data.history.some((h: { action: string }) => h.action === "restore")).toBe(true)

        // Il lock è stato rilasciato: si può salvare di nuovo.
        expect((await post("/admin/stripe/settings", { automatic_payment_methods: false })).status).toBe(200)
      })
    })

    describe("POST /admin/stripe/settings/test-connection", () => {
      it("senza chiave: 400 not_configured, nessuna chiamata a Stripe", async () => {
        const res = await post("/admin/stripe/settings/test-connection", {})
        expect(res.status).toBe(400)
        expect(res.data.type).toBe("not_configured")
        expect(stripeCalls).toHaveLength(0)
      })

      it("chiave inserita (non salvata): dati dell'account, nulla scritto, chiave mai restituita", async () => {
        const res = await post("/admin/stripe/settings/test-connection", { secret_key: SK_TEST })
        expect(res.status).toBe(200)
        expect(res.data).toEqual({
          ok: true,
          mode: "test",
          livemode: false,
          key_source: "request",
          account: { id: "acct_test_123", display_name: "Zampilo Test", country: "IT", charges_enabled: true },
        })
        expectNoSecrets(res.data)
        expect(stripeCalls).toEqual([{ method: "GET", path: "/v1/account", auth: `Bearer ${SK_TEST}` }])
        expect(await stripeRows()).toHaveLength(0)
      })

      it("chiave salvata rifiutata da Stripe: 502 con un messaggio nostro (senza la chiave)", async () => {
        await post("/admin/stripe/settings", { secret_key: SK_TEST_BAD })
        const res = await post("/admin/stripe/settings/test-connection", {})
        expect(res.status).toBe(502)
        expect(res.data.type).toBe("stripe_error")
        expect(res.data.message).toMatch(/rifiutato la chiave/)
        expectNoSecrets(res.data)
        expect(JSON.stringify(res.data)).not.toContain("sk_test_")
      })

      it("chiave nel corpo non valida: 400 prima di chiamare Stripe", async () => {
        const res = await post("/admin/stripe/settings/test-connection", { secret_key: PK_TEST })
        expect(res.status).toBe(400)
        expect(stripeCalls).toHaveLength(0)
      })
    })

    describe("GET /store/payment-config", () => {
      let storeHeaders: { headers: Record<string, string> }
      beforeEach(async () => {
        storeHeaders = generateStoreHeaders({ publishableKey: await generatePublishableKey(container) })
      })

      it("richiede la chiave pubblicabile del negozio", async () => {
        expect((await api.get("/store/payment-config").catch((e) => e.response)).status).toBe(400)
      })

      it("senza configurazione: Stripe spento, loghi decisi dallo storefront", async () => {
        const res = await api.get("/store/payment-config", storeHeaders)
        expect(res.data).toEqual({ stripe: { enabled: false, publishable_key: null, mode: null }, payment_badges: null })
      })

      it("dopo il salvataggio: solo dati pubblici, aggiornati subito, mai segreti", async () => {
        // Prima lettura: in cache con Stripe spento.
        await api.get("/store/payment-config", storeHeaders)
        await post("/admin/stripe/settings", {
          secret_key: SK_TEST,
          publishable_key: PK_TEST,
          webhook_secret: WHSEC,
          payment_badges: ["visa", "mastercard", "klarna"],
        })
        const res = await api.get("/store/payment-config", storeHeaders)
        expect(res.data).toEqual({
          stripe: { enabled: true, publishable_key: PK_TEST, mode: "test" },
          payment_badges: ["visa", "mastercard", "klarna"],
        })
        expectNoSecrets(res.data)
        expect(JSON.stringify(res.data)).not.toMatch(/sk_|whsec_|enc:v1/)
      })
    })

    describe("provider di pagamento", () => {
      it("pp_stripe_stripe è sempre registrato e, senza chiave, fallisce con un errore chiaro", async () => {
        const payment = container.resolve(Modules.PAYMENT)
        const providers = await payment.listPaymentProviders({ id: "pp_stripe_stripe" })
        expect(providers).toHaveLength(1)

        const collection = await payment.createPaymentCollections({ currency_code: "eur", amount: 10 })
        await expect(
          payment.createPaymentSession(collection.id, {
            provider_id: "pp_stripe_stripe",
            currency_code: "eur",
            amount: 10,
            data: {},
          })
        ).rejects.toThrow(/Stripe non è configurato/)
        expect(stripeCalls).toHaveLength(0)
      })
    })
  },
})
