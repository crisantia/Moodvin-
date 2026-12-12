import { CjClient, type StoredCjToken } from "../../modules/cj-dropshipping/lib/client"
import { fingerprintTokenStore, type CjTokenRow, type CjTokenRowData } from "../../modules/cj-dropshipping/lib/token-store"
import { secretFingerprint } from "../config/secret-crypto"

const DAY = 24 * 60 * 60 * 1000

/** Righe cj_token in memoria. */
const memoryRepo = (initial: CjTokenRow[] = []) => {
  const rows = [...initial]
  let n = rows.length
  return {
    rows,
    findByFingerprint: async (fp: string | null) => rows.find((r) => r.key_fingerprint === fp) ?? null,
    create: async (data: CjTokenRowData) => void rows.push({ id: `cjtok_${++n}`, ...data }),
    update: async (id: string, data: CjTokenRowData) => {
      const i = rows.findIndex((r) => r.id === id)
      rows[i] = { id, ...data }
    },
  }
}

const row = (id: string, fp: string | null, accessToken: string): CjTokenRow => ({
  id,
  key_fingerprint: fp,
  open_id: "42",
  access_token: accessToken,
  access_token_expires_at: new Date(Date.now() + 10 * DAY),
  refresh_token: "r",
  refresh_token_expires_at: new Date(Date.now() + 100 * DAY),
})

const token = (accessToken: string): StoredCjToken => ({
  openId: "42",
  accessToken,
  accessTokenExpiresAt: new Date(Date.now() + 10 * DAY),
  refreshToken: "r",
  refreshTokenExpiresAt: new Date(Date.now() + 100 * DAY),
})

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response

describe("fingerprintTokenStore", () => {
  const fpA = secretFingerprint("key-A")
  const fpB = secretFingerprint("key-B")

  it("restituisce solo il token della chiave corrente", async () => {
    const repo = memoryRepo([row("t1", fpA, "access-A")])
    expect((await fingerprintTokenStore(repo, fpA, { adoptLegacy: false }).get())?.accessToken).toBe("access-A")
    expect(await fingerprintTokenStore(repo, fpB, { adoptLegacy: false }).get()).toBeNull()
  })

  it("con una chiave nuova salva una riga separata e non tocca quella vecchia", async () => {
    const repo = memoryRepo([row("t1", fpA, "access-A")])
    await fingerprintTokenStore(repo, fpB, { adoptLegacy: false }).save(token("access-B"))
    expect(repo.rows).toHaveLength(2)
    expect(repo.rows.find((r) => r.key_fingerprint === fpA)?.access_token).toBe("access-A")
    expect(repo.rows.find((r) => r.key_fingerprint === fpB)?.access_token).toBe("access-B")
  })

  it("riga senza impronta (prima dell'aggiornamento): vale solo per la chiave del .env e la adotta", async () => {
    const repo = memoryRepo([row("legacy", null, "access-legacy")])
    expect(await fingerprintTokenStore(repo, fpB, { adoptLegacy: false }).get()).toBeNull()

    const store = fingerprintTokenStore(repo, fpA, { adoptLegacy: true })
    expect((await store.get())?.accessToken).toBe("access-legacy")
    await store.save(token("access-A2"))
    expect(repo.rows).toEqual([expect.objectContaining({ id: "legacy", key_fingerprint: fpA, access_token: "access-A2" })])
  })
})

describe("CjClient con token per chiave", () => {
  const tokenResponse = (accessToken: string) =>
    json({
      code: 200,
      data: {
        openId: 42,
        accessToken,
        accessTokenExpiryDate: new Date(Date.now() + 15 * DAY).toISOString(),
        refreshToken: "refresh",
        refreshTokenExpiryDate: new Date(Date.now() + 180 * DAY).toISOString(),
      },
    })

  const client = (apiKey: string, repo: ReturnType<typeof memoryRepo>, fetchImpl: jest.Mock, adoptLegacy = false) =>
    new CjClient({
      apiKey,
      qps: 1000,
      sleep: async () => {},
      fetchImpl: fetchImpl as unknown as typeof fetch,
      tokenStore: fingerprintTokenStore(repo, secretFingerprint(apiKey), { adoptLegacy }),
    })

  it("cambiando chiave non riusa il token della precedente: ne chiede uno nuovo con la chiave nuova", async () => {
    const repo = memoryRepo([row("t1", secretFingerprint("key-A"), "access-A")])
    const fetchImpl = jest.fn().mockResolvedValueOnce(tokenResponse("access-B")).mockResolvedValueOnce(json({ code: 200, data: [] }))

    await client("key-B", repo, fetchImpl).getStockByVid("v1")

    expect(String(fetchImpl.mock.calls[0][0])).toContain("/authentication/getAccessToken")
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({ apiKey: "key-B" })
    expect(fetchImpl.mock.calls[1][1].headers["CJ-Access-Token"]).toBe("access-B")
  })

  it("checkCredentials: riusa il token valido (renewed false) o ne ottiene uno (renewed true)", async () => {
    const repo = memoryRepo([row("t1", secretFingerprint("key-A"), "access-A")])
    const noFetch = jest.fn()
    await expect(client("key-A", repo, noFetch).checkCredentials()).resolves.toMatchObject({ renewed: false, openId: "42" })
    expect(noFetch).not.toHaveBeenCalled()

    const fetchImpl = jest.fn().mockResolvedValueOnce(tokenResponse("access-C"))
    const check = await client("key-C", repo, fetchImpl).checkCredentials()
    expect(check.renewed).toBe(true)
    expect(check.accessTokenExpiresAt).toBeInstanceOf(Date)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("checkCredentials: chiave rifiutata da CJ → errore di autenticazione, nessun token salvato", async () => {
    const repo = memoryRepo()
    const fetchImpl = jest.fn().mockResolvedValueOnce(json({ code: 1600001, message: "Invalid API key" }))
    await expect(client("key-bad", repo, fetchImpl).checkCredentials()).rejects.toMatchObject({ name: "CjApiError", isAuth: true })
    expect(repo.rows).toHaveLength(0)
  })
})
