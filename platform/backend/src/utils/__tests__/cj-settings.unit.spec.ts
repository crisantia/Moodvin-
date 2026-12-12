import {
  CJ_SETTING_DEFAULTS,
  cjSettingsChanges,
  cjSettingsFromEnv,
  CjSettingsUpdateSchema,
  presentCjSettings,
  resolveCjSettings,
  toCjRuntimeOptions,
} from "../cj/settings"

describe("cjSettingsFromEnv", () => {
  it("senza variabili non restituisce nulla (valgono i predefiniti)", () => {
    expect(cjSettingsFromEnv({})).toEqual({})
    expect(cjSettingsFromEnv({ CJ_API_KEY: "", CJ_QPS: "", CJ_SANDBOX: "", CJ_FROM_COUNTRY: " " })).toEqual({})
  })

  it("legge le variabili come faceva medusa-config.ts", () => {
    expect(
      cjSettingsFromEnv({
        CJ_API_KEY: "CJ123@api@abc",
        CJ_QPS: "2",
        CJ_SANDBOX: "false",
        CJ_AUTO_PAY: "true",
        CJ_LOGISTIC_NAME: "CJPacket Ordinary",
        CJ_FROM_COUNTRY: "de",
      })
    ).toEqual({
      api_key: "CJ123@api@abc",
      qps: 2,
      sandbox: false,
      auto_pay: true,
      logistic_name: "CJPacket Ordinary",
      from_country: "DE",
    })
  })

  it("CJ_SANDBOX: tutto tranne \"false\" è prova; CJ_AUTO_PAY: solo \"true\" attiva", () => {
    expect(cjSettingsFromEnv({ CJ_SANDBOX: "true" }).sandbox).toBe(true)
    expect(cjSettingsFromEnv({ CJ_SANDBOX: "no" }).sandbox).toBe(true)
    expect(cjSettingsFromEnv({ CJ_AUTO_PAY: "yes" }).auto_pay).toBe(false)
  })

  it("ignora CJ_QPS non validi", () => {
    expect(cjSettingsFromEnv({ CJ_QPS: "abc" }).qps).toBeUndefined()
    expect(cjSettingsFromEnv({ CJ_QPS: "0" }).qps).toBeUndefined()
    expect(cjSettingsFromEnv({ CJ_QPS: "2.7" }).qps).toBe(2)
  })
})

describe("resolveCjSettings (precedenza Admin > .env > predefinito)", () => {
  it("niente salvato e niente .env: predefiniti (come prima delle impostazioni Admin)", () => {
    const r = resolveCjSettings({}, {})
    expect(r.values).toEqual(CJ_SETTING_DEFAULTS)
    expect(new Set(Object.values(r.sources))).toEqual(new Set(["default"]))
    expect(toCjRuntimeOptions(r.values)).toEqual({
      apiKey: "",
      qps: 1,
      sandbox: true,
      autoPay: false,
      logisticName: undefined,
      defaultFromCountry: "CN",
    })
  })

  it("solo .env: stessi valori di prima, fonte env", () => {
    const env = cjSettingsFromEnv({ CJ_API_KEY: "env-key-123", CJ_SANDBOX: "false", CJ_QPS: "3" })
    const r = resolveCjSettings({}, env)
    expect(r.values).toMatchObject({ api_key: "env-key-123", sandbox: false, qps: 3, auto_pay: false })
    expect(r.sources).toMatchObject({ api_key: "env", sandbox: "env", qps: "env", auto_pay: "default" })
  })

  it("il valore salvato nell'Admin vince sul .env, campo per campo", () => {
    const r = resolveCjSettings(
      { api_key: { value: "admin-key-456" }, auto_pay: { value: true } },
      { api_key: "env-key-123", auto_pay: false, sandbox: false }
    )
    expect(r.values).toMatchObject({ api_key: "admin-key-456", auto_pay: true, sandbox: false })
    expect(r.sources).toMatchObject({ api_key: "admin", auto_pay: "admin", sandbox: "env", qps: "default" })
  })

  it("logistic_name salvato vuoto = \"il più economico\" anche se il .env ha un corriere", () => {
    const r = resolveCjSettings({ logistic_name: { value: "" } }, { logistic_name: "DHL" })
    expect(r.values.logistic_name).toBeNull()
    expect(r.sources.logistic_name).toBe("admin")
    expect(toCjRuntimeOptions(r.values).logisticName).toBeUndefined()
  })

  it("un valore salvato non valido si ignora (con avviso) e vale il .env", () => {
    const r = resolveCjSettings({ qps: { value: 50 }, from_country: { value: "ITA" } }, { qps: 2 })
    expect(r.values.qps).toBe(2)
    expect(r.sources.qps).toBe("env")
    expect(r.values.from_country).toBe("CN")
    expect(r.warnings.qps).toMatch(/non valido/)
    expect(r.warnings.from_country).toBeDefined()
  })

  it("chiave salvata ma non decifrabile: si usa CJ_API_KEY e si avvisa", () => {
    const r = resolveCjSettings({ api_key: { value: null, error: "SETTINGS_ENCRYPTION_KEY non impostata" } }, { api_key: "env-key-123" })
    expect(r.values.api_key).toBe("env-key-123")
    expect(r.sources.api_key).toBe("env")
    expect(r.warnings.api_key).toMatch(/SETTINGS_ENCRYPTION_KEY/)
  })
})

describe("CjSettingsUpdateSchema (zod)", () => {
  const parse = (body: unknown) => CjSettingsUpdateSchema.safeParse(body)

  it("accetta valori validi e li normalizza", () => {
    const r = parse({ from_country: " de ", logistic_name: "  ", qps: 10, sandbox: false, api_key: " CJ1@api@abcdef " })
    expect(r.success).toBe(true)
    expect(r.data).toEqual({ from_country: "DE", logistic_name: null, qps: 10, sandbox: false, api_key: "CJ1@api@abcdef" })
  })

  it.each([
    [{ qps: 0 }, "qps"],
    [{ qps: 11 }, "qps"],
    [{ qps: 1.5 }, "qps"],
    [{ qps: "2" }, "qps"],
    [{ from_country: "ITA" }, "from_country"],
    [{ from_country: "1T" }, "from_country"],
    [{ sandbox: "false" }, "sandbox"],
    [{ auto_pay: 1 }, "auto_pay"],
    [{ api_key: "corta" }, "api_key"],
    [{ api_key: "con spazi dentro" }, "api_key"],
    [{ logistic_name: "x".repeat(101) }, "logistic_name"],
  ])("rifiuta %j", (body, field) => {
    const r = parse(body)
    expect(r.success).toBe(false)
    expect(r.error!.issues.some((i) => i.path[0] === field)).toBe(true)
  })

  it("rifiuta chiavi sconosciute, corpo vuoto e campi sia salvati sia ripristinati", () => {
    expect(parse({ apiKey: "CJ1@api@abcdef" }).success).toBe(false)
    expect(parse({}).success).toBe(false)
    expect(parse({ reset: [] }).success).toBe(false)
    expect(parse({ qps: 2, reset: ["qps"] }).success).toBe(false)
    expect(parse({ reset: ["unknown"] }).success).toBe(false)
  })

  it("accetta solo ripristini", () => {
    expect(parse({ reset: ["api_key", "qps"] }).success).toBe(true)
  })
})

describe("cjSettingsChanges", () => {
  it("salva i campi indicati (chiave come segreto) e cancella quelli da ripristinare", () => {
    expect(cjSettingsChanges({ api_key: "CJ1@api@abcdef", logistic_name: null, reset: ["qps"] })).toEqual([
      { path: "cj/api_key", value: "CJ1@api@abcdef", is_secret: true },
      { path: "cj/logistic_name", value: "", is_secret: false },
      { path: "cj/qps", value: null, is_secret: false },
    ])
  })
})

describe("presentCjSettings", () => {
  it("non espone mai la chiave API, solo le ultime 4 cifre e la fonte", () => {
    const resolved = resolveCjSettings({ api_key: { value: "CJ1234567@api@secretwxyz" } }, {})
    const updated_at = new Date("2026-12-12T10:00:00Z")
    const view = presentCjSettings(resolved, { api_key: { updated_at, updated_by: "user_1" } })
    expect(JSON.stringify(view)).not.toContain("secretwxyz".slice(0, 6))
    expect(view.api_key).toEqual({
      set: true,
      last4: "wxyz",
      source: "admin",
      updated_at: updated_at.toISOString(),
      updated_by: "user_1",
    })
  })

  it("chiave assente: source none; chiave dal .env: source env senza audit", () => {
    expect(presentCjSettings(resolveCjSettings({}, {})).api_key).toMatchObject({ set: false, last4: null, source: "none" })
    expect(presentCjSettings(resolveCjSettings({}, { api_key: "env-key-9876" })).api_key).toMatchObject({
      set: true,
      last4: "9876",
      source: "env",
      updated_at: null,
    })
  })

  it("riporta valore e fonte di ogni campo", () => {
    const view = presentCjSettings(resolveCjSettings({ qps: { value: 4 } }, { sandbox: false }))
    expect(view.qps).toMatchObject({ value: 4, source: "admin" })
    expect(view.sandbox).toMatchObject({ value: false, source: "env" })
    expect(view.from_country).toMatchObject({ value: "CN", source: "default" })
  })
})
