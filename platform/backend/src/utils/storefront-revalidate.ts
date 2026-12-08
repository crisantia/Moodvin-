/**
 * Quali cache del negozio svuotare per ogni evento del catalogo (funzione pura,
 * testata in __tests__/storefront-revalidate.unit.spec.ts). Le etichette sono
 * quelle dello storefront (lib/cache/catalog-tags.ts).
 */

export type StorefrontCatalogTag = "products" | "categories" | "collections" | "regions" | "product-options"

/** Le categorie e le collezioni del negozio includono i loro prodotti: cambiano insieme. */
const BY_ENTITY: Record<string, StorefrontCatalogTag[]> = {
  product: ["products", "categories", "collections", "product-options"],
  "product-variant": ["products", "categories", "collections", "product-options"],
  "product-category": ["categories", "products"],
  "product-collection": ["collections", "products"],
  region: ["regions", "products"],
  // Saldi e prezzi per quantità: cambiano i prezzi mostrati su schede e pagine prodotto.
  "price-list": ["products", "categories", "collections"],
}

/** Azioni extra oltre a created/updated/deleted (eventi dei prezzi di un listino). */
const EXTRA_ACTIONS: Record<string, string[]> = {
  "price-list": ["prices_added", "prices_updated", "prices_removed"],
}

export const STOREFRONT_REVALIDATE_EVENTS = Object.keys(BY_ENTITY).flatMap((entity) =>
  ["created", "updated", "deleted", ...(EXTRA_ACTIONS[entity] ?? [])].map((action) => `${entity}.${action}`)
)

export const tagsForEvent = (eventName: string): StorefrontCatalogTag[] => {
  const entity = eventName.slice(0, eventName.lastIndexOf("."))
  return BY_ENTITY[entity] ?? []
}

/** URL dello storefront da avvisare (STOREFRONT_REVALIDATE_URLS, separati da virgola). */
export const revalidateUrls = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//.test(u))
