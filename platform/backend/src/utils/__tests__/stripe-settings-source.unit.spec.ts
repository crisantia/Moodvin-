import type { StoredConfigValue } from "../../modules/app-config"
import {
  loadStripeSettings,
  readSavedStripeSettings,
  sharedStripeSettingsSource,
  type StripeSettingsReader,
  StripeSettingsSource,
  stripeSettingsVersion,
} from "../stripe/settings-source"
import { fakeStripeKey } from "../../../integration-tests/utils/fake-stripe-keys"

const SK_TEST = fakeStripeKey("sk_test", "51FakeKeyForUnitTests000004242")
const SK_TEST_2 = fakeStripeKey("sk_test", "51FakeKeyForUnitTests000005555")

/** appConfig finto: valori in memoria e revisione che cresce a ogni scrittura, come il servizio vero. */
class FakeAppConfig implements StripeSettingsReader {
  rows: Record<string, StoredConfigValue> = {}
  revision = 0
  reads = 0

  set(path: string, value: unknown, extra: Partial<StoredConfigValue> = {}) {
    this.rows[path] = {
      path,
      value,
      is_secret: false,
      scope: "default",
      updated_by: "user_1",
      updated_at: new Date("2026-12-13T10:00:00.000Z"),
      ...extra,
    }
    this.revision++
  }

  async getValues(prefix: string) {
    this.reads++
    return Object.fromEntries(Object.entries(this.rows).filter(([path]) => path.startsWith(prefix)))
  }

  getRevision() {
    return this.revision
  }
}

describe("readSavedStripeSettings / loadStripeSettings", () => {
  it("senza appConfig: solo .env", async () => {
    const state = await loadStripeSettings(null, { secret_key: SK_TEST })
    expect(state.values.secret_key).toBe(SK_TEST)
    expect(state.sources.secret_key).toBe("env")
    expect(state.audit).toEqual({})
  })

  it("legge solo i percorsi stripe/ noti, con autore e data", async () => {
    const app = new FakeAppConfig()
    app.set("stripe/secret_key", SK_TEST)
    app.set("stripe/sconosciuto", "x")
    app.set("cj/api_key", "altro")
    const { saved, audit } = await readSavedStripeSettings(app)
    expect(saved).toEqual({ secret_key: { value: SK_TEST } })
    expect(audit.secret_key?.updated_by).toBe("user_1")
  })

  it("segreto illeggibile: passa l'errore al resolver (che torna al .env)", async () => {
    const app = new FakeAppConfig()
    app.set("stripe/secret_key", null, { error: "chiave diversa" })
    const state = await loadStripeSettings(app, { secret_key: SK_TEST_2 })
    expect(state.values.secret_key).toBe(SK_TEST_2)
    expect(state.warnings.secret_key).toBe("chiave diversa")
  })
})

describe("stripeSettingsVersion", () => {
  it("stabile per gli stessi dati, diversa dopo ogni salvataggio o cancellazione", () => {
    const a = new Date("2026-12-13T10:00:00.000Z")
    const b = new Date("2026-12-13T10:00:00.001Z")
    const v1 = stripeSettingsVersion({ secret_key: { updated_at: a, updated_by: "u" } })
    expect(v1).toMatch(/^[0-9a-f]{16}$/)
    expect(stripeSettingsVersion({ secret_key: { updated_at: a, updated_by: "altro" } })).toBe(v1)
    expect(stripeSettingsVersion({ secret_key: { updated_at: b, updated_by: "u" } })).not.toBe(v1)
    expect(stripeSettingsVersion({})).not.toBe(v1)
    expect(
      stripeSettingsVersion({ secret_key: { updated_at: a, updated_by: "u" }, publishable_key: { updated_at: a, updated_by: "u" } })
    ).not.toBe(v1)
  })
})

describe("StripeSettingsSource (cache)", () => {
  it("entro il TTL e con la stessa revisione non rilegge", async () => {
    const app = new FakeAppConfig()
    app.set("stripe/secret_key", SK_TEST)
    let now = 1_000
    const source = new StripeSettingsSource(() => app, {}, 30_000, () => now)
    await source.get()
    now += 29_000
    await source.get()
    expect(app.reads).toBe(1)
    now += 2_000
    await source.get()
    expect(app.reads).toBe(2)
  })

  it("dopo una scrittura (revisione nuova) rilegge subito, senza aspettare il TTL", async () => {
    const app = new FakeAppConfig()
    app.set("stripe/secret_key", SK_TEST)
    const source = new StripeSettingsSource(() => app, {}, 30_000, () => 0)
    expect((await source.get()).values.secret_key).toBe(SK_TEST)
    app.set("stripe/secret_key", SK_TEST_2)
    expect((await source.get()).values.secret_key).toBe(SK_TEST_2)
  })

  it("richieste in parallelo: una sola lettura", async () => {
    const app = new FakeAppConfig()
    const source = new StripeSettingsSource(() => app, {})
    await Promise.all([source.get(), source.get(), source.get()])
    expect(app.reads).toBe(1)
  })

  it("fresh e invalidate: rilegge; appConfig non risolvibile: solo .env", async () => {
    const app = new FakeAppConfig()
    const source = new StripeSettingsSource(() => app, {})
    await source.get()
    await source.get({ fresh: true })
    source.invalidate()
    await source.get()
    expect(app.reads).toBe(3)

    const broken = new StripeSettingsSource(
      () => {
        throw new Error("non registrato")
      },
      { secret_key: SK_TEST }
    )
    expect((await broken.get()).values.secret_key).toBe(SK_TEST)
  })

  it("sorgente condivisa: una per istanza di appConfig", () => {
    const a = new FakeAppConfig()
    const b = new FakeAppConfig()
    expect(sharedStripeSettingsSource(a, {})).toBe(sharedStripeSettingsSource(a, {}))
    expect(sharedStripeSettingsSource(a, {})).not.toBe(sharedStripeSettingsSource(b, {}))
  })
})
