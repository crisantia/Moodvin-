/**
 * Lettura dal catalogo Medusa (Store API, publishable key): il CMS salva solo
 * handle, e qui verifica che esistano davvero. Prezzi e prodotti restano in Medusa.
 */

export type MedusaConfig = { url?: string; publishableKey?: string }

export const medusaConfigFromEnv = (): MedusaConfig => ({
  url: process.env.MEDUSA_URL,
  publishableKey: process.env.MEDUSA_PUBLISHABLE_KEY,
})

export type HandleKind = "category" | "collection" | "product"

const PATHS: Record<HandleKind, { path: string; key: string }> = {
  category: { path: "/store/product-categories", key: "product_categories" },
  collection: { path: "/store/collections", key: "collections" },
  product: { path: "/store/products", key: "products" },
}

/** Handle Medusa: minuscole, numeri, trattini; le categorie possono avere "/" (sottocategorie). */
export const isValidHandleFormat = (handle: string, kind: HandleKind) =>
  (kind === "category" ? /^[a-z0-9]+(?:[-/][a-z0-9]+)*$/ : /^[a-z0-9]+(?:-[a-z0-9]+)*$/).test(handle)

type FetchLike = (url: string, init: RequestInit) => Promise<{ ok: boolean; json: () => Promise<unknown> }>

/**
 * true/false se Medusa risponde; null se non è configurato o non raggiungibile
 * (in quel caso non si blocca il redattore: si verifica solo il formato).
 */
export const handleExists = async (
  kind: HandleKind,
  handle: string,
  config: MedusaConfig = medusaConfigFromEnv(),
  fetchImpl: FetchLike = fetch
): Promise<boolean | null> => {
  if (!config.url || !config.publishableKey) return null
  const { path, key } = PATHS[kind]
  const url = `${config.url.replace(/\/$/, "")}${path}?handle=${encodeURIComponent(handle)}&fields=id&limit=1`
  try {
    const res = await fetchImpl(url, {
      headers: { "x-publishable-api-key": config.publishableKey },
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) return null
    const body = (await res.json()) as Record<string, unknown>
    const list = body[key]
    return Array.isArray(list) ? list.length > 0 : null
  } catch {
    return null
  }
}

const KIND_LABELS: Record<HandleKind, string> = {
  category: "categoria",
  collection: "collezione",
  product: "prodotto",
}

/** Validatore Payload per un campo handle: formato + esistenza in Medusa. */
export const validateMedusaHandle =
  (kind: HandleKind, { required = false }: { required?: boolean } = {}) =>
  async (value: unknown): Promise<true | string> => {
    if (value === null || value === undefined || value === "") {
      return required ? `Indica la ${KIND_LABELS[kind]} (handle)` : true
    }
    if (typeof value !== "string" || !isValidHandleFormat(value, kind)) {
      return `Handle non valido: solo minuscole, numeri e trattini (es. "cani-e-gatti")`
    }
    const exists = await handleExists(kind, value)
    return exists === false ? `Nessuna ${KIND_LABELS[kind]} con handle "${value}" in Medusa` : true
  }
