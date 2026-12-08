/**
 * Interruttori pubblici del negozio (Admin → "Impostazioni negozio"), letti da
 * GET /store/store-settings. Funzioni pure, testate in __tests__/flags.test.ts.
 */
export type PublicStoreFlags = {
  /** Campo "codice sconto" anche nel carrello a scomparsa. */
  cart_drawer_promo_code: boolean
  /** Etichette offerta ("3x2", "-20%", "Da 3 pz: -20%") su schede e pagina prodotto. */
  offer_badges: boolean
  /** Bundle "Spesso comprati insieme". */
  bundles_enabled: boolean
}

/** Come nel backend: tutto acceso finché l'Admin non decide diversamente. */
export const DEFAULT_PUBLIC_STORE_FLAGS: PublicStoreFlags = {
  cart_drawer_promo_code: true,
  offer_badges: true,
  bundles_enabled: true,
}

/** Qualunque risposta (anche vuota o vecchia) diventa un oggetto completo. */
export const normalizePublicStoreFlags = (value: unknown): PublicStoreFlags => {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {}
  const keys = Object.keys(DEFAULT_PUBLIC_STORE_FLAGS) as (keyof PublicStoreFlags)[]
  return Object.fromEntries(
    keys.map((key) => [key, typeof input[key] === "boolean" ? input[key] : DEFAULT_PUBLIC_STORE_FLAGS[key]])
  ) as PublicStoreFlags
}
