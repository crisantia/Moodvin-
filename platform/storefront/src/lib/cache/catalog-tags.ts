/**
 * Cache del catalogo (prodotti, categorie, collezioni, region…) e delle
 * impostazioni del negozio ("store-settings", interruttori dall'Admin)
 * e dei contenuti del CMS ("cms").
 * Funzioni pure, testate in __tests__/catalog-tags.test.ts.
 *
 * Ogni dato del catalogo ha due etichette di cache:
 * - una per visitatore ("products-<cacheId>"), usata quando cambia il carrello o il paese;
 * - una globale ("catalog:products"), che il backend svuota quando cambia il catalogo
 *   (POST /api/revalidate). In più scade da sola dopo CATALOG_REVALIDATE_SECONDS:
 *   rete di sicurezza se un avviso si perde.
 */

export const CATALOG_TAGS = [
  "products",
  "categories",
  "collections",
  "regions",
  "product-options",
  "store-settings",
  // Configurazione pagamenti (Admin → Impostazioni → Stripe): chiave pubblicabile, Stripe attivo, loghi.
  "payment-config",
  // Contenuti del CMS Payload (home, banner, categorie): avviso da platform/cms.
  "cms",
] as const
export type CatalogTag = (typeof CATALOG_TAGS)[number]

/** Al massimo 5 minuti di ritardo anche senza avviso dal backend. */
export const CATALOG_REVALIDATE_SECONDS = 300

export const isCatalogTag = (tag: unknown): tag is CatalogTag =>
  typeof tag === "string" && (CATALOG_TAGS as readonly string[]).includes(tag)

export const globalCatalogTag = (tag: CatalogTag): string => `catalog:${tag}`

export type CacheOptions = { tags: string[]; revalidate?: number }

/** Opzioni `next` per una fetch: etichetta per visitatore, globale e scadenza per il catalogo. */
export const cacheOptionsFor = (tag: string, cacheId: string | null | undefined): CacheOptions | Record<string, never> => {
  const tags = cacheId ? [`${tag}-${cacheId}`] : []
  if (isCatalogTag(tag)) {
    return { tags: [...tags, globalCatalogTag(tag)], revalidate: CATALOG_REVALIDATE_SECONDS }
  }
  return tags.length ? { tags } : {}
}

/** Etichette valide da una richiesta di revalidate (sconosciute e doppioni scartati). */
export const parseRevalidateTags = (body: unknown): CatalogTag[] => {
  const tags = (body as { tags?: unknown } | null)?.tags
  return Array.isArray(tags) ? [...new Set(tags.filter(isCatalogTag))] : []
}
