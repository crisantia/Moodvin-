import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../../src/modules/app-config"
import { adminHeaders, createAdminUser } from "../../../utils/admin"

/**
 * Senza SETTINGS_ENCRYPTION_KEY: la chiave API non si salva (errore chiaro), le
 * altre impostazioni sì, e la chiave resta quella del .env.
 */
process.env.JWT_SECRET = "supersecret"
// " " = non impostata (il codice fa trim). Non "" né delete: loadEnv di medusa-config.ts (dotenv-expand)
// rimetterebbe i valori del .env locale, che non sovrascrive solo le variabili non vuote.
process.env.SETTINGS_ENCRYPTION_KEY = " "
for (const name of ["CJ_QPS", "CJ_SANDBOX", "CJ_AUTO_PAY", "CJ_LOGISTIC_NAME", "CJ_FROM_COUNTRY"]) process.env[name] = " "
process.env.CJ_API_KEY = "CJ1234567@api@envkey000001234"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  env: { JWT_SECRET: "supersecret" },
  testSuite: ({ api, getContainer }) => {
    beforeEach(async () => {
      await createAdminUser(adminHeaders, getContainer())
    })

    it("mostra che la cifratura non è disponibile e la chiave viene dal .env", async () => {
      const res = await api.get("/admin/cj/settings", adminHeaders)
      expect(res.data.encryption_available).toBe(false)
      expect(res.data.settings.api_key).toMatchObject({ set: true, last4: "1234", source: "env" })
      expect(JSON.stringify(res.data)).not.toContain("envkey")
    })

    it("rifiuta il salvataggio della chiave con un messaggio chiaro e non salva nulla", async () => {
      const res = await api
        .post("/admin/cj/settings", { api_key: "CJ1234567@api@newkey000005678", qps: 2 }, adminHeaders)
        .catch((e) => e.response)
      expect(res.status).toBe(400)
      expect(res.data.message).toMatch(/SETTINGS_ENCRYPTION_KEY/)
      const rows = await getContainer().resolve<AppConfigModuleService>(APP_CONFIG_MODULE).listConfigEntries({})
      expect(rows).toHaveLength(0)
    })

    it("le impostazioni non segrete si salvano comunque", async () => {
      const res = await api.post("/admin/cj/settings", { qps: 2, sandbox: true }, adminHeaders)
      expect(res.status).toBe(200)
      expect(res.data.settings).toMatchObject({
        qps: { value: 2, source: "admin" },
        api_key: { last4: "1234", source: "env" },
      })
    })
  },
})
