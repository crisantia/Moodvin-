import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { randomBytes } from "crypto"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../../src/modules/app-config"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../../src/modules/cj-dropshipping"
import { updateCjSettingsWorkflow } from "../../../../src/workflows/cj/workflows/update-cj-settings"
import { adminHeaders, createAdminUser } from "../../../utils/admin"

/**
 * Impostazioni CJ dall'Admin (docs/adr/0005-impostazioni-configurabili.md).
 * Le variabili vanno impostate prima che il runner carichi medusa-config.ts (beforeAll).
 * Nessuna chiamata vera a CJ: fetch verso CJ è sostituito e accetta solo le richieste di token.
 */
process.env.JWT_SECRET = "supersecret"
process.env.SETTINGS_ENCRYPTION_KEY = randomBytes(32).toString("base64")
// " " = non impostata (il codice fa trim). Non "" né delete: loadEnv di medusa-config.ts (dotenv-expand)
// rimetterebbe i valori del .env locale, che non sovrascrive solo le variabili non vuote.
for (const name of ["CJ_API_KEY", "CJ_QPS", "CJ_SANDBOX", "CJ_AUTO_PAY", "CJ_LOGISTIC_NAME"]) process.env[name] = " "
process.env.CJ_FROM_COUNTRY = "de"

jest.setTimeout(120 * 1000)

const CJ_HOST = "https://developers.cjdropshipping.com"
const DAY = 24 * 60 * 60 * 1000
const GOOD_KEY = "CJ1234567@api@goodkey0000wxyz"
const BAD_KEY = "CJ1234567@api@badkey00000bad1"

const cjJson = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } })

medusaIntegrationTestRunner({
  env: { JWT_SECRET: "supersecret" },
  testSuite: ({ api, getContainer }) => {
    const realFetch = globalThis.fetch
    const cjCalls: { path: string; apiKey?: string }[] = []
    let container: MedusaContainer
    let userId: string

    beforeAll(() => {
      jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
        if (!url.startsWith(CJ_HOST)) return realFetch(input, init)
        const path = new URL(url).pathname.replace("/api2.0/v1", "")
        const body = init?.body ? (JSON.parse(String(init.body)) as { apiKey?: string }) : {}
        cjCalls.push({ path, apiKey: body.apiKey })
        // Solo il token: qualunque altra chiamata (ordini, pagamenti…) fa fallire il test.
        if (path !== "/authentication/getAccessToken") throw new Error(`Chiamata CJ non prevista nei test: ${path}`)
        if (body.apiKey !== GOOD_KEY) return cjJson({ code: 1600001, result: false, message: "Invalid API key", data: null })
        return cjJson({
          code: 200,
          result: true,
          message: "Success",
          data: {
            openId: 123,
            accessToken: "access-good",
            accessTokenExpiryDate: new Date(Date.now() + 15 * DAY).toISOString(),
            refreshToken: "refresh-good",
            refreshTokenExpiryDate: new Date(Date.now() + 180 * DAY).toISOString(),
          },
        })
      })
    })

    afterAll(() => jest.restoreAllMocks())

    beforeEach(async () => {
      container = getContainer()
      const { user } = await createAdminUser(adminHeaders, container)
      userId = user.id
      cjCalls.length = 0
      // Il database torna pulito a ogni test: anche le impostazioni in memoria.
      container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE).invalidateSettings()
    })

    const appConfig = () => container.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
    const cj = () => container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const post = (path: string, body: unknown) => api.post(path, body, adminHeaders).catch((e) => e.response)

    describe("GET /admin/cj/settings", () => {
      it("senza nulla salvato: valori del .env e predefiniti, chiave non impostata", async () => {
        const res = await api.get("/admin/cj/settings", adminHeaders)
        expect(res.status).toBe(200)
        expect(res.data.encryption_available).toBe(true)
        expect(res.data.settings).toMatchObject({
          api_key: { set: false, last4: null, source: "none" },
          sandbox: { value: true, source: "default" },
          auto_pay: { value: false, source: "default" },
          logistic_name: { value: null, source: "default" },
          from_country: { value: "DE", source: "env" },
          qps: { value: 1, source: "default" },
        })
        // Comportamento di runtime identico a prima: integrazione spenta, opzioni dal .env.
        await expect(cj().isConfigured()).resolves.toBe(false)
        await expect(cj().getOptions()).resolves.toMatchObject({ sandbox: true, autoPay: false, defaultFromCountry: "DE", qps: 1 })
      })

      it("richiede l'autenticazione Admin", async () => {
        const res = await api.get("/admin/cj/settings").catch((e) => e.response)
        expect(res.status).toBe(401)
      })
    })

    describe("POST /admin/cj/settings", () => {
      it.each([
        [{ qps: 11 }],
        [{ qps: 0 }],
        [{ from_country: "ITA" }],
        [{ sandbox: "false" }],
        [{ api_key: "corta" }],
        [{ unknown_field: true }],
        [{}],
        [{ qps: 2, reset: ["qps"] }],
      ])("rifiuta corpi non validi: %j", async (body) => {
        const res = await post("/admin/cj/settings", body)
        expect(res.status).toBe(400)
        expect(res.data.type).toBe("invalid_data")
      })

      it("salva, cifra la chiave, registra l'autore e vale subito senza riavvio", async () => {
        const res = await post("/admin/cj/settings", {
          api_key: GOOD_KEY,
          sandbox: false,
          auto_pay: true,
          logistic_name: "CJPacket Ordinary",
          from_country: "us",
          qps: 3,
        })
        expect(res.status).toBe(200)
        expect(res.data.changed.sort()).toEqual(["api_key", "auto_pay", "from_country", "logistic_name", "qps", "sandbox"])
        // La chiave non torna mai indietro: solo presenza, ultime 4 cifre e fonte.
        expect(JSON.stringify(res.data)).not.toContain("goodkey")
        expect(res.data.settings.api_key).toMatchObject({ set: true, last4: "wxyz", source: "admin", updated_by: userId })
        expect(res.data.settings).toMatchObject({
          sandbox: { value: false, source: "admin" },
          auto_pay: { value: true, source: "admin" },
          logistic_name: { value: "CJPacket Ordinary", source: "admin" },
          from_country: { value: "US", source: "admin" },
          qps: { value: 3, source: "admin" },
        })
        expect(res.data.settings.qps.updated_at).toEqual(expect.any(String))

        // Nel database: cifrata, mai in chiaro; autore salvato su ogni riga.
        const rows = await appConfig().listConfigEntries({ path: { $like: "cj/%" } })
        expect(rows).toHaveLength(6)
        const keyRow = rows.find((r) => r.path === "cj/api_key")!
        expect(keyRow.is_secret).toBe(true)
        expect(keyRow.value).toMatch(/^enc:v1:/)
        expect(keyRow.value).not.toContain("goodkey")
        expect(rows.every((r) => r.updated_by === userId && r.scope === "default" && r.scope_id === "0")).toBe(true)

        // Il modulo CJ usa subito i nuovi valori.
        await expect(cj().getOptions()).resolves.toEqual({
          apiKey: GOOD_KEY,
          sandbox: false,
          autoPay: true,
          logisticName: "CJPacket Ordinary",
          defaultFromCountry: "US",
          qps: 3,
        })
        await expect(cj().isConfigured()).resolves.toBe(true)
      })

      it("emette l'evento cj-settings.updated senza la chiave", async () => {
        const eventBus = container.resolve(Modules.EVENT_BUS)
        const emit = jest.spyOn(eventBus, "emit")
        await post("/admin/cj/settings", { api_key: GOOD_KEY, qps: 2 })
        const events = emit.mock.calls.flatMap(([messages]) => (Array.isArray(messages) ? messages : [messages]))
        const event = events.find((m) => m.name === "cj-settings.updated")
        expect(event?.data).toEqual({ changed: ["api_key", "qps"], actor_id: userId })
        expect(JSON.stringify(events)).not.toContain("goodkey")
        emit.mockRestore()
      })

      it("reset: si torna al valore del .env o al predefinito", async () => {
        await post("/admin/cj/settings", { from_country: "US", qps: 4, api_key: GOOD_KEY })
        const res = await post("/admin/cj/settings", { reset: ["from_country", "qps", "api_key"] })
        expect(res.status).toBe(200)
        expect(res.data.settings).toMatchObject({
          from_country: { value: "DE", source: "env" },
          qps: { value: 1, source: "default" },
          api_key: { set: false, source: "none" },
        })
        expect(await appConfig().listConfigEntries({ path: { $like: "cj/%" } })).toHaveLength(0)
        await expect(cj().isConfigured()).resolves.toBe(false)
      })

      it("corriere vuoto salvato = il più economico", async () => {
        const res = await post("/admin/cj/settings", { logistic_name: "" })
        expect(res.data.settings.logistic_name).toMatchObject({ value: null, source: "admin" })
        await expect(cj().getOptions()).resolves.toMatchObject({ logisticName: undefined })
      })
    })

    describe("compensazione", () => {
      it("se un passo successivo fallisce, i valori precedenti vengono ripristinati", async () => {
        await post("/admin/cj/settings", { api_key: GOOD_KEY, qps: 2 })
        const before = await appConfig().listConfigEntries({ path: { $like: "cj/%" } }, { order: { path: "ASC" } })

        const spy = jest.spyOn(cj(), "invalidateSettings").mockImplementationOnce(() => {
          throw new Error("errore simulato")
        })
        const { errors } = await updateCjSettingsWorkflow(container).run({
          input: { update: { qps: 5, sandbox: false, reset: ["api_key"] }, actor_id: "user_other" },
          throwOnError: false,
        })
        spy.mockRestore()
        expect(errors.length).toBeGreaterThan(0)

        const after = await appConfig().listConfigEntries({ path: { $like: "cj/%" } }, { order: { path: "ASC" } })
        const pick = (rows: typeof before) => rows.map((r) => ({ path: r.path, value: r.value, is_secret: r.is_secret, updated_by: r.updated_by }))
        expect(pick(after)).toEqual(pick(before))
        const res = await api.get("/admin/cj/settings", adminHeaders)
        expect(res.data.settings).toMatchObject({ qps: { value: 2 }, sandbox: { source: "default" }, api_key: { last4: "wxyz" } })
      })
    })

    describe("POST /admin/cj/settings/test-connection", () => {
      it("senza chiave: 400 not_configured, nessuna chiamata a CJ", async () => {
        const res = await post("/admin/cj/settings/test-connection", {})
        expect(res.status).toBe(400)
        expect(res.data.type).toBe("not_configured")
        expect(cjCalls).toHaveLength(0)
      })

      it("chiave valida: ok, token nuovo la prima volta e riusato dopo", async () => {
        await post("/admin/cj/settings", { api_key: GOOD_KEY })
        const first = await post("/admin/cj/settings/test-connection", {})
        expect(first.status).toBe(200)
        expect(first.data).toMatchObject({
          ok: true,
          key_source: "admin",
          sandbox: true,
          account: { open_id_present: true },
          token: { renewed: true, expires_at: expect.any(String) },
        })
        const second = await post("/admin/cj/settings/test-connection", {})
        expect(second.data.token.renewed).toBe(false)
        expect(cjCalls).toEqual([{ path: "/authentication/getAccessToken", apiKey: GOOD_KEY }])
      })

      it("cambiando chiave non si riusa il token della precedente; chiave rifiutata → 502 cj_error", async () => {
        await post("/admin/cj/settings", { api_key: GOOD_KEY })
        expect((await post("/admin/cj/settings/test-connection", {})).status).toBe(200)

        await post("/admin/cj/settings", { api_key: BAD_KEY })
        const res = await post("/admin/cj/settings/test-connection", {})
        expect(res.status).toBe(502)
        expect(res.data).toMatchObject({ type: "cj_error", code: 1600001 })
        expect(res.data.message).toMatch(/credenziali/)
        expect(cjCalls.map((c) => c.apiKey)).toEqual([GOOD_KEY, BAD_KEY])
        expect(cjCalls.every((c) => c.path === "/authentication/getAccessToken")).toBe(true)
      })
    })
  },
})
