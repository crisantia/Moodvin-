/**
 * Costanti condivise con lo storefront (platform/storefront/src/lib/stores/registry.ts):
 * stesse lingue e stessi negozi. Se ne aggiungi uno, aggiornalo in entrambi.
 */
export const LOCALES = ["it", "en", "de", "fr", "es"] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = "it"

export const LOCALE_LABELS: Record<Locale, string> = {
  it: "Italiano",
  en: "English",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
}

export const STORES = ["b2c", "b2b"] as const
export type StoreId = (typeof STORES)[number]

export const STORE_LABELS: Record<StoreId, string> = {
  b2c: "Negozio privati (B2C)",
  b2b: "Negozio aziende (B2B)",
}

/** Slug riservato della home. */
export const HOME_SLUG = "home"
