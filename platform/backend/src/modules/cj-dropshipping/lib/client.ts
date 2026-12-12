import { CjApiError } from "./errors"
import { RateLimiter } from "./rate-limiter"
import type {
  CjCreateOrderInput,
  CjCreateOrderResult,
  CjEnvelope,
  CjFreightOption,
  CjInventory,
  CjListProduct,
  CjOrderDetail,
  CjProductData,
  CjProductSearchResult,
  CjStockData,
  CjTokenData,
  CjTrackInfo,
} from "./types"

export const CJ_BASE_URL = "https://developers.cjdropshipping.com/api2.0/v1"

/** Token salvato (vedi TokenStore). */
export type StoredCjToken = {
  openId: string | null
  accessToken: string
  accessTokenExpiresAt: Date
  refreshToken: string
  refreshTokenExpiresAt: Date
}

/**
 * Dove si conserva il token (Repository). In produzione è il database del modulo,
 * condiviso tra le istanze; nei test una variabile in memoria.
 */
export interface CjTokenStore {
  get(): Promise<StoredCjToken | null>
  save(token: StoredCjToken): Promise<void>
}

export type CjClientOptions = {
  apiKey: string
  baseUrl?: string
  /** Richieste al secondo consentite dal livello dell'account CJ (1 sul piano gratuito). */
  qps?: number
  /** Tentativi massimi per errori temporanei (rete, 429, 5xx, "system busy"). */
  maxAttempts?: number
  tokenStore: CjTokenStore
  fetchImpl?: typeof fetch
  now?: () => number
  sleep?: (ms: number) => Promise<void>
}

type RequestOptions = {
  query?: Record<string, string | number | boolean | Array<string | number> | undefined>
  body?: unknown
  auth?: boolean
}

/** Margine prima della scadenza oltre il quale il token si rinnova. */
const TOKEN_RENEW_MARGIN_MS = 24 * 60 * 60 * 1000

/**
 * Client dell'API CJ (pattern Adapter/Gateway): espone metodi tipizzati e
 * nasconde token, limite di velocità, tentativi con attesa crescente e la
 * busta di risposta {code, data, message} di CJ.
 */
export class CjClient {
  private readonly baseUrl: string
  private readonly limiter: RateLimiter
  private readonly maxAttempts: number
  private readonly fetchImpl: typeof fetch
  private readonly now: () => number
  private readonly sleep: (ms: number) => Promise<void>
  /** Un solo rinnovo del token alla volta per processo (single-flight). */
  private tokenInFlight: Promise<string> | null = null

  constructor(private readonly options: CjClientOptions) {
    if (!options.apiKey) throw new Error("CjClient: chiave API mancante (Impostazioni CJ o CJ_API_KEY)")
    this.baseUrl = (options.baseUrl ?? CJ_BASE_URL).replace(/\/$/, "")
    this.now = options.now ?? Date.now
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)))
    this.limiter = new RateLimiter(options.qps ?? 1, this.now, this.sleep)
    this.maxAttempts = options.maxAttempts ?? 3
    this.fetchImpl = options.fetchImpl ?? fetch
  }

  // ---------------------------------------------------------------- prodotti

  async searchProducts(params: {
    keyword?: string
    page?: number
    size?: number
    countryCode?: string
  }): Promise<CjProductSearchResult> {
    const data = await this.request<{
      pageNumber: number
      pageSize: number
      totalRecords: number
      totalPages: number
      content?: { productList?: CjListProduct[] }[]
    }>("GET", "/product/listV2", {
      query: {
        keyWord: params.keyword || undefined,
        page: params.page ?? 1,
        size: params.size ?? 20,
        countryCode: params.countryCode,
      },
    })
    return {
      pageNumber: data.pageNumber,
      pageSize: data.pageSize,
      totalRecords: data.totalRecords,
      totalPages: data.totalPages,
      products: (data.content ?? []).flatMap((c) => c.productList ?? []),
    }
  }

  getProduct(pid: string): Promise<CjProductData> {
    return this.request<CjProductData>("GET", "/product/query", { query: { pid } })
  }

  /**
   * Giacenze di tutte le varianti di un prodotto con una sola chiamata (10 punti),
   * per vid. Il dettaglio prodotto non le include (inventories: null).
   */
  async getInventoryByPid(pid: string): Promise<Record<string, CjInventory[]>> {
    const data = await this.request<{
      variantInventories?: { vid: string; inventory?: CjInventory[] | null }[] | null
    }>("GET", "/product/stock/getInventoryByPid", { query: { pid } })
    return Object.fromEntries((data?.variantInventories ?? []).map((v) => [v.vid, v.inventory ?? []]))
  }

  getStockByVid(vid: string): Promise<CjStockData[]> {
    return this.request<CjStockData[]>("GET", "/product/stock/queryByVid", { query: { vid } }).then(
      (rows) => (rows ?? []).map((row) => ({ ...row, vid }))
    )
  }

  // ---------------------------------------------------------------- ordini

  createOrder(input: CjCreateOrderInput): Promise<CjCreateOrderResult> {
    return this.request<CjCreateOrderResult>("POST", "/shopping/order/createOrderV2", { body: input })
  }

  getOrderDetail(orderId: string): Promise<CjOrderDetail> {
    return this.request<CjOrderDetail>("GET", "/shopping/order/getOrderDetail", { query: { orderId } })
  }

  /** Elimina un ordine CJ non ancora pagato (stato CREATED o IN_CART): compensazione. */
  deleteOrder(orderId: string): Promise<unknown> {
    return this.request("DELETE", "/shopping/order/deleteOrder", { query: { orderId } })
  }

  // ---------------------------------------------------------------- logistica

  calculateFreight(input: {
    startCountryCode: string
    endCountryCode: string
    zip?: string
    products: { vid: string; quantity: number }[]
  }): Promise<CjFreightOption[]> {
    return this.request<CjFreightOption[]>("POST", "/logistic/freightCalculate", { body: input })
  }

  trackInfo(trackNumbers: string[]): Promise<CjTrackInfo[]> {
    if (!trackNumbers.length) return Promise.resolve([])
    return this.request<CjTrackInfo[]>("GET", "/logistic/trackInfo", { query: { trackNumber: trackNumbers } })
  }

  // ---------------------------------------------------------------- webhook

  /** Registra gli URL dei webhook (un URL HTTPS pubblico per argomento). */
  setWebhooks(topics: Partial<Record<"product" | "stock" | "order" | "logistics", string>>): Promise<unknown> {
    const body = Object.fromEntries(
      Object.entries(topics).map(([topic, url]) => [topic, { type: url ? "ENABLE" : "CANCEL", callbackUrls: url ? [url] : [] }])
    )
    return this.request("POST", "/webhook/set", { body })
  }

  /**
   * Verifica della chiave senza consumare punti della quota: ottiene (o riusa, se
   * ancora valido) il token di accesso. renewed = true se CJ ha appena emesso un
   * token per questa chiave; false se è stato riusato quello salvato.
   */
  async checkCredentials(): Promise<{ renewed: boolean; openId: string | null; accessTokenExpiresAt: Date | null }> {
    const before = await this.options.tokenStore.get()
    const token = await this.getAccessToken()
    const after = await this.options.tokenStore.get()
    return {
      renewed: before?.accessToken !== token,
      openId: after?.openId ?? null,
      accessTokenExpiresAt: after?.accessTokenExpiresAt ?? null,
    }
  }

  /** openId dell'account: è la chiave per verificare la firma dei webhook. */
  async getOpenId(): Promise<string | null> {
    await this.getAccessToken()
    return (await this.options.tokenStore.get())?.openId ?? null
  }

  // ---------------------------------------------------------------- base

  /**
   * Una chiamata all'API: limite di velocità, token, tentativi con attesa
   * crescente (1s, 2s, 4s… più una parte casuale) e un rinnovo del token se scaduto.
   */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const auth = options.auth ?? true
    let renewedToken = false

    for (let attempt = 1; ; attempt++) {
      try {
        const token = auth ? await this.getAccessToken() : undefined
        return await this.send<T>(method, path, options, token)
      } catch (error) {
        if (error instanceof CjApiError) {
          if (auth && error.isAuth && !renewedToken) {
            renewedToken = true
            await this.invalidateToken()
            continue
          }
          if (error.isQuotaExhausted || !error.retryable || attempt >= this.maxAttempts) throw error
        } else if (attempt >= this.maxAttempts) {
          throw error
        }
        await this.sleep(1000 * 2 ** (attempt - 1) + Math.floor(Math.random() * 250))
      }
    }
  }

  private async send<T>(method: string, path: string, options: RequestOptions, token?: string): Promise<T> {
    const url = new URL(this.baseUrl + path)
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined) continue
      for (const v of Array.isArray(value) ? value : [value]) url.searchParams.append(key, String(v))
    }

    await this.limiter.acquire()
    const response = await this.fetchImpl(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "CJ-Access-Token": token } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })

    let envelope: CjEnvelope<T> | undefined
    try {
      envelope = (await response.json()) as CjEnvelope<T>
    } catch {
      envelope = undefined
    }

    if (!response.ok || !envelope || envelope.code !== 200) {
      throw new CjApiError(
        envelope?.message || `CJ ${method} ${path}: HTTP ${response.status}`,
        envelope?.code ?? response.status,
        response.status,
        envelope?.requestId
      )
    }
    return envelope.data
  }

  // ---------------------------------------------------------------- token

  private async getAccessToken(): Promise<string> {
    const stored = await this.options.tokenStore.get()
    if (stored && stored.accessTokenExpiresAt.getTime() - this.now() > TOKEN_RENEW_MARGIN_MS) {
      return stored.accessToken
    }
    this.tokenInFlight ??= this.renewToken(stored).finally(() => {
      this.tokenInFlight = null
    })
    return this.tokenInFlight
  }

  private async renewToken(stored: StoredCjToken | null): Promise<string> {
    const canRefresh = stored && stored.refreshTokenExpiresAt.getTime() - this.now() > TOKEN_RENEW_MARGIN_MS
    const data = canRefresh
      ? await this.send<CjTokenData>("POST", "/authentication/refreshAccessToken", {
          body: { refreshToken: stored!.refreshToken },
        }).catch(() => this.requestNewToken())
      : await this.requestNewToken()

    const token: StoredCjToken = {
      openId: data.openId != null ? String(data.openId) : stored?.openId ?? null,
      accessToken: data.accessToken,
      accessTokenExpiresAt: new Date(data.accessTokenExpiryDate),
      refreshToken: data.refreshToken,
      refreshTokenExpiresAt: new Date(data.refreshTokenExpiryDate),
    }
    await this.options.tokenStore.save(token)
    return token.accessToken
  }

  private requestNewToken(): Promise<CjTokenData> {
    return this.send<CjTokenData>("POST", "/authentication/getAccessToken", { body: { apiKey: this.options.apiKey } })
  }

  /** Forza il rinnovo alla prossima chiamata (token rifiutato da CJ). */
  private async invalidateToken(): Promise<void> {
    const stored = await this.options.tokenStore.get()
    if (stored) {
      await this.options.tokenStore.save({ ...stored, accessTokenExpiresAt: new Date(0) })
    }
  }
}
