/**
 * Avviso allo storefront quando un contenuto pubblicato cambia: POST /api/revalidate
 * con l'etichetta "cms" (stesso meccanismo del backend Medusa per il catalogo).
 * Logica pura + invio separato, così si testa senza rete.
 */

export const CMS_CACHE_TAG = "cms"

type Publishable = { _status?: "draft" | "published" | null } | null | undefined

/**
 * Serve avvisare solo se la versione pubblicata cambia: pubblicazione, modifica
 * di un contenuto pubblicato o ritiro (pubblicato → bozza). Salvare una bozza di
 * un contenuto mai pubblicato non cambia il negozio.
 * Raccolte senza bozze (es. media): sempre.
 */
export const affectsPublishedContent = (doc: Publishable, previousDoc?: Publishable): boolean => {
  const hasDrafts = doc?._status !== undefined || previousDoc?._status !== undefined
  if (!hasDrafts) return true
  return doc?._status === "published" || previousDoc?._status === "published"
}

/** URL di revalidate dalla variabile d'ambiente (separati da virgola, vuoti scartati). */
export const parseRevalidateUrls = (raw: string | undefined): string[] =>
  (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//.test(s))

export type RevalidateResult = { url: string; ok: boolean; status?: number; error?: string }

type FetchLike = (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number }>

/**
 * Invia l'avviso a tutti gli storefront. Non lancia mai: un negozio irraggiungibile
 * non deve impedire il salvataggio nel CMS (la cache scade comunque da sola).
 */
export const notifyStorefronts = async (
  urls: string[],
  secret: string | undefined,
  fetchImpl: FetchLike = fetch,
  timeoutMs = 3000
): Promise<RevalidateResult[]> => {
  if (!secret || !urls.length) return []
  return Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetchImpl(url, {
          method: "POST",
          headers: { "content-type": "application/json", "x-revalidate-secret": secret },
          body: JSON.stringify({ tags: [CMS_CACHE_TAG] }),
          signal: AbortSignal.timeout(timeoutMs),
        })
        return { url, ok: res.ok, status: res.status }
      } catch (error) {
        return { url, ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    })
  )
}
