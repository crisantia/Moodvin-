import { CjClient, type StoredCjToken } from "../../modules/cj-dropshipping/lib/client";
import { CjApiError } from "../../modules/cj-dropshipping/lib/errors";
import { RateLimiter } from "../../modules/cj-dropshipping/lib/rate-limiter";

const DAY = 24 * 60 * 60 * 1000;

const memoryStore = (initial: StoredCjToken | null = null) => {
  let token = initial;
  return { get: async () => token, save: async (t: StoredCjToken) => void (token = t), peek: () => token };
};

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

const tokenResponse = (n = 1) =>
  json({
    code: 200,
    data: {
      openId: 42,
      accessToken: `access-${n}`,
      accessTokenExpiryDate: new Date(Date.now() + 180 * DAY).toISOString(),
      refreshToken: `refresh-${n}`,
      refreshTokenExpiryDate: new Date(Date.now() + 180 * DAY).toISOString(),
    },
  });

const client = (fetchImpl: jest.Mock, store = memoryStore()) =>
  new CjClient({ apiKey: "CJ@api@key", tokenStore: store, fetchImpl: fetchImpl as unknown as typeof fetch, qps: 1000, sleep: async () => {} });

describe("CjClient", () => {
  it("ottiene il token, lo salva e lo manda negli header", async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(json({ code: 200, data: { pid: "p1", variants: [] } }));
    const store = memoryStore();
    const product = await client(fetchImpl, store).getProduct("p1");

    expect(product.pid).toBe("p1");
    expect(String(fetchImpl.mock.calls[0][0])).toContain("/authentication/getAccessToken");
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({ apiKey: "CJ@api@key" });
    expect(String(fetchImpl.mock.calls[1][0])).toContain("/product/query?pid=p1");
    expect(fetchImpl.mock.calls[1][1].headers["CJ-Access-Token"]).toBe("access-1");
    expect(store.peek()?.openId).toBe("42");
  });

  it("riusa il token salvato finché è valido", async () => {
    const store = memoryStore({
      openId: "42",
      accessToken: "saved",
      accessTokenExpiresAt: new Date(Date.now() + 10 * DAY),
      refreshToken: "r",
      refreshTokenExpiresAt: new Date(Date.now() + 100 * DAY),
    });
    const fetchImpl = jest.fn().mockResolvedValue(json({ code: 200, data: [] }));
    await client(fetchImpl, store).getStockByVid("v1");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][1].headers["CJ-Access-Token"]).toBe("saved");
  });

  it("rinnova il token rifiutato e ripete la chiamata una volta", async () => {
    const store = memoryStore({
      openId: "42",
      accessToken: "old",
      accessTokenExpiresAt: new Date(Date.now() + 10 * DAY),
      refreshToken: "r",
      refreshTokenExpiresAt: new Date(Date.now() + 100 * DAY),
    });
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(json({ code: 1600001, message: "Invalid token", data: null }))
      .mockResolvedValueOnce(tokenResponse(2))
      .mockResolvedValueOnce(json({ code: 200, data: [] }));
    await client(fetchImpl, store).getStockByVid("v1");
    expect(String(fetchImpl.mock.calls[1][0])).toContain("/authentication/refreshAccessToken");
    expect(fetchImpl.mock.calls[2][1].headers["CJ-Access-Token"]).toBe("access-2");
  });

  it("riprova gli errori temporanei e si arrende dopo maxAttempts", async () => {
    const store = memoryStore({
      openId: "42",
      accessToken: "t",
      accessTokenExpiresAt: new Date(Date.now() + 10 * DAY),
      refreshToken: "r",
      refreshTokenExpiresAt: new Date(Date.now() + 100 * DAY),
    });
    const busy = json({ code: 1600200, message: "Too much request", data: null }, 429);
    const fetchImpl = jest.fn().mockResolvedValueOnce(busy).mockResolvedValueOnce(json({ code: 200, data: [] }));
    await expect(client(fetchImpl, store).getStockByVid("v1")).resolves.toEqual([]);

    const failing = jest.fn().mockResolvedValue(busy);
    await expect(client(failing, store).getStockByVid("v1")).rejects.toBeInstanceOf(CjApiError);
    expect(failing).toHaveBeenCalledTimes(3);
  });

  it("non riprova errori definitivi né la quota esaurita", async () => {
    const store = memoryStore({
      openId: "42",
      accessToken: "t",
      accessTokenExpiresAt: new Date(Date.now() + 10 * DAY),
      refreshToken: "r",
      refreshTokenExpiresAt: new Date(Date.now() + 100 * DAY),
    });
    const duplicate = jest.fn().mockResolvedValue(json({ code: 1603003, message: "Order exist", data: null }));
    const error = await client(duplicate, store).createOrder({} as never).catch((e) => e);
    expect(error).toMatchObject({ code: 1603003, retryable: false });
    expect(duplicate).toHaveBeenCalledTimes(1);

    const quota = jest.fn().mockResolvedValue(json({ code: 16900500, message: "Insufficient points", data: null }, 429));
    await expect(client(quota, store).getStockByVid("v")).rejects.toMatchObject({ isQuotaExhausted: true });
    expect(quota).toHaveBeenCalledTimes(1);
  });

  it("appiattisce i risultati della ricerca prodotti", async () => {
    const store = memoryStore({
      openId: "42",
      accessToken: "t",
      accessTokenExpiresAt: new Date(Date.now() + 10 * DAY),
      refreshToken: "r",
      refreshTokenExpiresAt: new Date(Date.now() + 100 * DAY),
    });
    const fetchImpl = jest.fn().mockResolvedValue(
      json({
        code: 200,
        data: { pageNumber: 1, pageSize: 20, totalRecords: 2, totalPages: 1, content: [{ productList: [{ id: "a", nameEn: "A" }] }, { productList: [{ id: "b", nameEn: "B" }] }] },
      })
    );
    const result = await client(fetchImpl, store).searchProducts({ keyword: "dog bowl" });
    expect(result.products.map((p) => p.id)).toEqual(["a", "b"]);
    expect(String(fetchImpl.mock.calls[0][0])).toContain("keyWord=dog+bowl");
  });
});

describe("RateLimiter", () => {
  it("distanzia le chiamate di almeno 1000/qps ms", async () => {
    let now = 0;
    const waits: number[] = [];
    const limiter = new RateLimiter(2, () => now, async (ms) => {
      waits.push(ms);
      now += ms;
    });
    await Promise.all([limiter.acquire(), limiter.acquire(), limiter.acquire()]);
    expect(waits).toEqual([500, 500]);
  });
});
