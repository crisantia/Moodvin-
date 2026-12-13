import { randomBytes } from "crypto"
import { decryptSecret, encryptSecret } from "../config/secret-crypto"
import {
  applyStripeUpdate,
  maskStripeSecret,
  presentStripeSettings,
  publicPaymentConfig,
  resolveStripeSettings,
  STRIPE_SETTING_DEFAULTS,
  stripeConsistencyErrors,
  stripeEnvFromProviderOptions,
  stripeKeyMode,
  stripeProviderOptionsFromEnv,
  stripeReadiness,
  stripeCheckoutVisibility,
  stripeSettingsChanges,
  stripeSettingsFromEnv,
  StripeSettingsUpdateSchema,
  StripeTestConnectionSchema,
  stripeUpdateTouchesKeys,
  stripeWebhookUrl,
  type StripeSettings,
} from "../stripe/settings"
import { fakeStripeKey } from "../../../integration-tests/utils/fake-stripe-keys"

// Chiavi finte con il formato giusto (non sono chiavi Stripe vere).
const SK_TEST = fakeStripeKey("sk_test", "51FakeKeyForUnitTests000004242")
const SK_LIVE = fakeStripeKey("sk_live", "51FakeKeyForUnitTests000009999")
const RK_TEST = fakeStripeKey("rk_test", "51FakeRestrictedKey0000001111")
const PK_TEST = fakeStripeKey("pk_test", "51FakeKeyForUnitTests00000pk01")
const PK_LIVE = fakeStripeKey("pk_live", "51FakeKeyForUnitTests00000pk02")
const WHSEC = fakeStripeKey("whsec", "FakeWebhookSecret000000abcd")

const values = (overrides: Partial<StripeSettings> = {}): StripeSettings => ({ ...STRIPE_SETTING_DEFAULTS, ...overrides })

describe("stripeKeyMode", () => {
  it.each([
    [SK_TEST, "test"],
    [SK_LIVE, "live"],
    [RK_TEST, "test"],
    [PK_LIVE, "live"],
    [WHSEC, null],
    ["", null],
    [undefined, null],
    ["sk_prod_abc", null],
  ])("%s → %s", (key, mode) => {
    expect(stripeKeyMode(key)).toBe(mode)
  })
})

describe("maskStripeSecret", () => {
  it("prefisso + •••• + ultime 4 cifre, mai il valore intero", () => {
    expect(maskStripeSecret(SK_TEST)).toBe("sk_test_••••4242")
    expect(maskStripeSecret(SK_LIVE)).toBe("sk_live_••••9999")
    expect(maskStripeSecret(WHSEC)).toBe("whsec_••••abcd")
    expect(maskStripeSecret(SK_TEST)).not.toContain("FakeKey")
  })
  it("vuoto: null; troppo corto: nessuna cifra mostrata", () => {
    expect(maskStripeSecret("")).toBeNull()
    expect(maskStripeSecret(null)).toBeNull()
    expect(maskStripeSecret("sk_test_abc")).toBe("sk_test_••••")
    expect(maskStripeSecret("short")).toBe("••••")
  })
})

describe("StripeSettingsUpdateSchema", () => {
  it("accetta chiavi con i prefissi giusti e toglie gli spazi", () => {
    const parsed = StripeSettingsUpdateSchema.parse({
      secret_key: `  ${SK_TEST} `,
      publishable_key: PK_TEST,
      webhook_secret: WHSEC,
      automatic_payment_methods: false,
      payment_badges: ["klarna", "visa", "visa"],
    })
    expect(parsed).toEqual({
      secret_key: SK_TEST,
      publishable_key: PK_TEST,
      webhook_secret: WHSEC,
      automatic_payment_methods: false,
      // Ordine stabile e senza doppioni.
      payment_badges: ["visa", "klarna"],
    })
  })

  it.each([
    [{ secret_key: PK_TEST }],
    [{ secret_key: "sk_prod_51FakeKeyForUnitTests" }],
    [{ secret_key: "sk_test_short" }],
    [{ secret_key: `${SK_TEST} extra` }],
    [{ publishable_key: SK_TEST }],
    [{ webhook_secret: SK_TEST }],
    [{ automatic_payment_methods: "false" }],
    [{ payment_badges: ["bitcoin"] }],
    [{ unknown: true }],
    [{}],
    [{ version: "0123456789abcdef" }],
    [{ secret_key: SK_TEST, reset: ["secret_key"] }],
    [{ secret_key: SK_TEST, version: "non-una-versione" }],
  ])("rifiuta %j", (body) => {
    expect(StripeSettingsUpdateSchema.safeParse(body).success).toBe(false)
  })

  it("accetta chiavi con restrizioni (rk_), reset e versione", () => {
    expect(StripeSettingsUpdateSchema.safeParse({ secret_key: RK_TEST, version: "0123456789abcdef" }).success).toBe(true)
    expect(StripeSettingsUpdateSchema.safeParse({ reset: ["publishable_key", "payment_badges"] }).success).toBe(true)
  })

  it("test-connection: chiave facoltativa ma, se c'è, valida", () => {
    expect(StripeTestConnectionSchema.safeParse({}).success).toBe(true)
    expect(StripeTestConnectionSchema.safeParse({ secret_key: SK_LIVE }).success).toBe(true)
    expect(StripeTestConnectionSchema.safeParse({ secret_key: PK_LIVE }).success).toBe(false)
  })
})

describe("stripeSettingsFromEnv / opzioni del provider", () => {
  it("senza variabili non restituisce nulla", () => {
    expect(stripeSettingsFromEnv({})).toEqual({})
    expect(stripeSettingsFromEnv({ STRIPE_API_KEY: " ", STRIPE_WEBHOOK_SECRET: "" })).toEqual({})
  })
  it("legge le variabili come faceva medusa-config.ts", () => {
    expect(
      stripeSettingsFromEnv({
        STRIPE_API_KEY: SK_TEST,
        STRIPE_WEBHOOK_SECRET: WHSEC,
        STRIPE_PUBLISHABLE_KEY: PK_TEST,
        STRIPE_AUTOMATIC_PAYMENT_METHODS: "false",
      })
    ).toEqual({ secret_key: SK_TEST, webhook_secret: WHSEC, publishable_key: PK_TEST, automatic_payment_methods: false })
    // Tutto tranne "false" lascia attivi i metodi automatici.
    expect(stripeSettingsFromEnv({ STRIPE_AUTOMATIC_PAYMENT_METHODS: "true" }).automatic_payment_methods).toBe(true)
    expect(stripeSettingsFromEnv({ STRIPE_AUTOMATIC_PAYMENT_METHODS: "no" }).automatic_payment_methods).toBe(true)
  })
  it("andata e ritorno tra variabili, opzioni del provider e impostazioni", () => {
    const env = { STRIPE_API_KEY: SK_TEST, STRIPE_WEBHOOK_SECRET: WHSEC, STRIPE_AUTOMATIC_PAYMENT_METHODS: "false" }
    const options = stripeProviderOptionsFromEnv(env)
    expect(options).toEqual({ apiKey: SK_TEST, webhookSecret: WHSEC, automaticPaymentMethods: false })
    expect(stripeEnvFromProviderOptions(options)).toEqual(stripeSettingsFromEnv(env))
    expect(stripeProviderOptionsFromEnv({})).toEqual({})
    expect(stripeEnvFromProviderOptions(undefined)).toEqual({})
  })
})

describe("resolveStripeSettings: Admin > .env > predefinito", () => {
  it("senza nulla: predefiniti (Stripe spento, metodi automatici accesi, loghi decisi dallo storefront)", () => {
    const r = resolveStripeSettings({}, {})
    expect(r.values).toEqual(STRIPE_SETTING_DEFAULTS)
    expect(Object.values(r.sources).every((s) => s === "default")).toBe(true)
  })

  it("campo per campo: l'Admin vince sul .env, il resto resta del .env", () => {
    const r = resolveStripeSettings(
      { secret_key: { value: SK_LIVE }, payment_badges: { value: ["visa", "klarna"] } },
      { secret_key: SK_TEST, webhook_secret: WHSEC, automatic_payment_methods: false }
    )
    expect(r.values).toEqual({
      secret_key: SK_LIVE,
      publishable_key: "",
      webhook_secret: WHSEC,
      automatic_payment_methods: false,
      payment_badges: ["visa", "klarna"],
    })
    expect(r.sources).toEqual({
      secret_key: "admin",
      publishable_key: "default",
      webhook_secret: "env",
      automatic_payment_methods: "env",
      payment_badges: "admin",
    })
  })

  it("valori salvati non validi o segreti illeggibili: ignorati con avviso, si usa il .env", () => {
    const r = resolveStripeSettings(
      {
        secret_key: { value: null, error: "SETTINGS_ENCRYPTION_KEY non impostata" },
        publishable_key: { value: "not-a-key" },
        automatic_payment_methods: { value: "yes" },
      },
      { secret_key: SK_TEST }
    )
    expect(r.values.secret_key).toBe(SK_TEST)
    expect(r.sources.secret_key).toBe("env")
    expect(r.values.publishable_key).toBe("")
    expect(r.values.automatic_payment_methods).toBe(true)
    expect(r.warnings).toEqual({
      secret_key: "SETTINGS_ENCRYPTION_KEY non impostata",
      publishable_key: "Valore salvato non valido: ignorato",
      automatic_payment_methods: "Valore salvato non valido: ignorato",
    })
  })
})

describe("coerenza delle chiavi (validazione prima di scrivere)", () => {
  it("test con test e live con live: nessun errore", () => {
    expect(stripeConsistencyErrors(values({ secret_key: SK_TEST, publishable_key: PK_TEST }))).toEqual([])
    expect(stripeConsistencyErrors(values({ secret_key: SK_LIVE, publishable_key: PK_LIVE }))).toEqual([])
    expect(stripeConsistencyErrors(values({ secret_key: RK_TEST, publishable_key: PK_TEST }))).toEqual([])
    expect(stripeConsistencyErrors(values({ secret_key: SK_TEST }))).toEqual([])
  })
  it("modalità diverse: errore che non contiene le chiavi", () => {
    const errors = stripeConsistencyErrors(values({ secret_key: SK_TEST, publishable_key: PK_LIVE }))
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/TEST.*LIVE/)
    expect(errors.join(" ")).not.toContain("FakeKey")
  })
  it("prefissi scambiati (es. dal .env): errore", () => {
    expect(stripeConsistencyErrors(values({ secret_key: PK_TEST }))).toHaveLength(1)
    expect(stripeConsistencyErrors(values({ publishable_key: SK_TEST }))).toHaveLength(1)
  })
  it("applyStripeUpdate: valori salvati dopo il salvataggio, per controllare prima di scrivere", () => {
    const saved = { secret_key: { value: SK_TEST }, publishable_key: { value: PK_TEST } }
    const next = applyStripeUpdate(saved, { secret_key: SK_LIVE, reset: ["publishable_key"] })
    expect(next).toEqual({ secret_key: { value: SK_LIVE } })
    // Una chiave LIVE con la pubblicabile TEST del .env verrebbe rifiutata.
    const resolved = resolveStripeSettings(next, { publishable_key: PK_TEST })
    expect(stripeConsistencyErrors(resolved.values)).toHaveLength(1)
    // L'originale non viene modificato.
    expect(saved.publishable_key).toEqual({ value: PK_TEST })
  })
  it("solo le modifiche alle chiavi richiedono coerenza", () => {
    expect(stripeUpdateTouchesKeys({ secret_key: SK_TEST })).toBe(true)
    expect(stripeUpdateTouchesKeys({ reset: ["publishable_key"] })).toBe(true)
    expect(stripeUpdateTouchesKeys({ payment_badges: ["visa"] })).toBe(false)
    expect(stripeUpdateTouchesKeys({ webhook_secret: WHSEC })).toBe(false)
  })
})

describe("stripeReadiness e configurazione pubblica", () => {
  it("senza chiave segreta: Stripe non offerto", () => {
    const r = stripeReadiness(values({ publishable_key: PK_TEST }))
    expect(r.enabled).toBe(false)
    expect(r.mode).toBe("test")
    expect(r.issues[0]).toMatch(/Chiave segreta mancante/)
  })
  it("solo chiave segreta (setup precedente con la pubblicabile nello storefront): attivo, avviso webhook", () => {
    const r = stripeReadiness(values({ secret_key: SK_TEST }))
    expect(r).toMatchObject({ enabled: true, mode: "test" })
    expect(r.issues.join(" ")).toMatch(/webhook/)
  })
  it("modalità diverse: non attivo (meglio nessun metodo che uno rotto)", () => {
    expect(stripeReadiness(values({ secret_key: SK_LIVE, publishable_key: PK_TEST, webhook_secret: WHSEC })).enabled).toBe(false)
  })
  it("configurazione pubblica: mai segreti", () => {
    const config = publicPaymentConfig(
      values({ secret_key: SK_LIVE, publishable_key: PK_LIVE, webhook_secret: WHSEC, payment_badges: ["visa"] })
    )
    expect(config).toEqual({
      stripe: { enabled: true, publishable_key: PK_LIVE, mode: "live" },
      payment_badges: ["visa"],
    })
    const json = JSON.stringify(config)
    expect(json).not.toContain(SK_LIVE)
    expect(json).not.toContain(WHSEC)
    expect(json).not.toContain("sk_")
  })
  it("chiave pubblicabile malformata (dal .env): null invece di una chiave rotta", () => {
    expect(publicPaymentConfig(values({ secret_key: SK_TEST, publishable_key: "pk_wrong" })).stripe.publishable_key).toBeNull()
  })
})

describe("stripeSettingsChanges", () => {
  it("segreti marcati come tali, reset = null", () => {
    expect(
      stripeSettingsChanges({
        secret_key: SK_TEST,
        automatic_payment_methods: false,
        payment_badges: ["visa"],
        reset: ["webhook_secret"],
        version: "0123456789abcdef",
      })
    ).toEqual([
      { path: "stripe/secret_key", value: SK_TEST, is_secret: true },
      { path: "stripe/automatic_payment_methods", value: false, is_secret: false },
      { path: "stripe/payment_badges", value: ["visa"], is_secret: false },
      { path: "stripe/webhook_secret", value: null, is_secret: true },
    ])
  })
})

describe("presentStripeSettings (vista Admin)", () => {
  it("segreti solo mascherati, fonte e autore dei valori salvati", () => {
    const at = new Date("2026-12-13T10:00:00.000Z")
    const resolved = resolveStripeSettings(
      { secret_key: { value: SK_TEST }, publishable_key: { value: PK_TEST } },
      { webhook_secret: WHSEC }
    )
    const view = presentStripeSettings(resolved, {
      secret_key: { updated_at: at, updated_by: "user_1" },
      publishable_key: { updated_at: at, updated_by: "user_2" },
    })
    expect(view.secret_key).toEqual({
      source: "admin",
      updated_at: at.toISOString(),
      updated_by: "user_1",
      set: true,
      masked: "sk_test_••••4242",
      mode: "test",
    })
    expect(view.webhook_secret).toEqual({ source: "env", updated_at: null, updated_by: null, set: true, masked: "whsec_••••abcd" })
    expect(view.publishable_key).toMatchObject({ value: PK_TEST, mode: "test", source: "admin" })
    const json = JSON.stringify(view)
    expect(json).not.toContain(SK_TEST)
    expect(json).not.toContain(WHSEC)
  })
  it("senza chiavi: non impostate", () => {
    const view = presentStripeSettings(resolveStripeSettings({}, {}))
    expect(view.secret_key).toMatchObject({ set: false, masked: null, mode: null, source: "default" })
    expect(view.publishable_key.value).toBeNull()
  })
})

describe("segreti Stripe cifrati", () => {
  it("andata e ritorno con il percorso come AAD; su un altro percorso non si decifra", () => {
    const key = randomBytes(32)
    const payload = encryptSecret(SK_LIVE, key, "stripe/secret_key")
    expect(payload).not.toContain("sk_live")
    expect(decryptSecret(payload, key, "stripe/secret_key")).toBe(SK_LIVE)
    expect(() => decryptSecret(payload, key, "stripe/webhook_secret")).toThrow()
  })
})

describe("stripeWebhookUrl", () => {
  it("URL del backend + percorso del provider (pp_stripe_stripe)", () => {
    expect(stripeWebhookUrl("https://api.example.com/")).toBe("https://api.example.com/hooks/payment/stripe_stripe")
    expect(stripeWebhookUrl("http://localhost:9000")).toBe("http://localhost:9000/hooks/payment/stripe_stripe")
  })
})

describe("stripeCheckoutVisibility (badge dell'Admin = ciò che vede il cliente)", () => {
  const ready = values({ secret_key: SK_TEST, publishable_key: PK_TEST, webhook_secret: WHSEC })
  it("chiavi a posto e una regione con Stripe: visibile", () => {
    expect(stripeCheckoutVisibility(ready, ["Europe"])).toEqual({ visible: true, missing: [], regions: ["Europe"] })
  })
  it("solo chiave segreta (il caso reale): non visibile, manca la pubblicabile e la regione", () => {
    const v = stripeCheckoutVisibility(values({ secret_key: SK_TEST }), [])
    expect(v.visible).toBe(false)
    expect(v.missing).toHaveLength(2)
    expect(v.missing[0]).toMatch(/pubblicabile/)
    expect(v.missing[1]).toMatch(/regione/)
  })
  it("chiavi a posto ma nessuna regione: non visibile e dice dove attivarlo", () => {
    const v = stripeCheckoutVisibility(ready, [])
    expect(v.visible).toBe(false)
    expect(v.missing).toEqual([expect.stringMatching(/Regioni/)])
  })
  it("senza chiave segreta: non visibile anche con la regione", () => {
    const v = stripeCheckoutVisibility(values({ publishable_key: PK_TEST }), ["Europe"])
    expect(v.visible).toBe(false)
    expect(v.missing[0]).toMatch(/Chiave segreta/)
  })
  it("modalità diverse (live + test): non visibile", () => {
    const v = stripeCheckoutVisibility(values({ secret_key: SK_LIVE, publishable_key: PK_TEST }), ["Europe"])
    expect(v.visible).toBe(false)
  })
})
