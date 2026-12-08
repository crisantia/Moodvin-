/**
 * Interruttori del negozio gestiti dall'Admin ("Impostazioni negozio").
 * Funzione pura: qualunque valore salvato (anche vecchio o incompleto) diventa
 * un StoreFlags completo; un campo mancante o non booleano prende il predefinito.
 */
export type StoreFlags = {
  /** Campo "codice sconto" anche nel carrello a scomparsa (carrello e checkout lo hanno sempre). */
  cart_drawer_promo_code: boolean
  /** Etichette offerta su schede e pagina prodotto ("-%", "3x2", "Da 3 pz"). L'avviso Omnibus resta sempre. */
  offer_badges: boolean
  /** Blocca gli sconti che portano un prodotto CJ sotto costo totale + margine minimo. */
  margin_protection: boolean
  /** Bundle "Spesso comprati insieme" (interruttore generale; ogni bundle ha anche il suo). */
  bundles_enabled: boolean
}

export const DEFAULT_STORE_FLAGS: StoreFlags = {
  cart_drawer_promo_code: true,
  offer_badges: true,
  margin_protection: true,
  bundles_enabled: true,
}

export const STORE_FLAG_KEYS = Object.keys(DEFAULT_STORE_FLAGS) as (keyof StoreFlags)[]

export const normalizeStoreFlags = (value: unknown): StoreFlags => {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {}
  return Object.fromEntries(
    STORE_FLAG_KEYS.map((key) => [key, typeof input[key] === "boolean" ? input[key] : DEFAULT_STORE_FLAGS[key]])
  ) as StoreFlags
}

/** Unisce una modifica parziale (solo chiavi note e booleane) alle impostazioni attuali. */
export const mergeStoreFlags = (current: StoreFlags, patch: unknown): StoreFlags =>
  normalizeStoreFlags({ ...current, ...normalizePatch(patch) })

const normalizePatch = (patch: unknown): Partial<StoreFlags> => {
  if (!patch || typeof patch !== "object") return {}
  return Object.fromEntries(
    Object.entries(patch as Record<string, unknown>).filter(
      ([key, v]) => (STORE_FLAG_KEYS as string[]).includes(key) && typeof v === "boolean"
    )
  ) as Partial<StoreFlags>
}

/** Interruttori che lo storefront può leggere (GET /store/store-settings); gli altri restano interni. */
export const PUBLIC_STORE_FLAG_KEYS = ["cart_drawer_promo_code", "offer_badges", "bundles_enabled"] as const
export type PublicStoreFlags = Pick<StoreFlags, (typeof PUBLIC_STORE_FLAG_KEYS)[number]>

export const publicStoreFlags = (flags: StoreFlags): PublicStoreFlags =>
  Object.fromEntries(PUBLIC_STORE_FLAG_KEYS.map((key) => [key, flags[key]])) as PublicStoreFlags
