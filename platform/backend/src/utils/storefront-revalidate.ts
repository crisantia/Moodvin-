/**
 * Quali cache del negozio svuotare per ogni evento del catalogo (funzione pura,
 * testata in __tests__/storefront-revalidate.unit.spec.ts). Le etichette sono
 * quelle dello storefront (lib/cache/catalog-tags.ts).
 */

export type StorefrontCatalogTag =
  | "products"
  | "categories"
  | "collections"
  | "regions"
  | "product-options"
  | "store-settings"
  | "payment-config"

/** Le categorie e le collezioni del negozio includono i loro prodotti: cambiano insieme. */
const BY_ENTITY: Record<string, StorefrontCatalogTag[]> = {
  product: ["products", "categories", "collections", "product-options"],
  "product-variant": ["products", "categories", "collections", "product-options"],
  "product-category": ["categories", "products"],
  "product-collection": ["collections", "products"],
  region: ["regions", "products"],
  // Saldi e prezzi per quantità: cambiano i prezzi mostrati su schede e pagine prodotto.
  "price-list": ["products", "categories", "collections"],
  // Promozioni automatiche e campagne: cambiano le etichette offerta ("3x2", "-20%").
  promotion: ["products"],
  campaign: ["products"],
  // Impostazioni negozio (workflow update-store-flags).
  "store-settings": ["store-settings"],
  // Impostazioni Stripe dall'Admin (workflow update-stripe-settings): chiave pubblicabile,
  // Stripe attivo o no, loghi dei pagamenti (GET /store/payment-config).
  "stripe-settings": ["payment-config"],
}

/** Azioni extra oltre a created/updated/deleted (eventi dei prezzi di un listino, regole delle promozioni). */
const EXTRA_ACTIONS: Record<string, string[]> = {
  "price-list": ["prices_added", "prices_updated", "prices_removed"],
  // Nomi verificati in Medusa 2.23: PromotionWorkflowEvents / CampaignWorkflowEvents (@medusajs/utils).
  promotion: ["rules_updated"],
  campaign: ["promotions_updated"],
}

/** Entità con un elenco di azioni diverso da created/updated/deleted. */
const ONLY_ACTIONS: Record<string, string[]> = {
  "store-settings": ["updated"],
  "stripe-settings": ["updated"],
}

export const STOREFRONT_REVALIDATE_EVENTS = Object.keys(BY_ENTITY).flatMap((entity) =>
  (ONLY_ACTIONS[entity] ?? ["created", "updated", "deleted", ...(EXTRA_ACTIONS[entity] ?? [])]).map(
    (action) => `${entity}.${action}`
  )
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
