import type { Locale } from "./locales"

/**
 * Traduzioni divise per area: un file per area e per lingua in
 * messages/<lingua>/<area>.json (es. messages/de/checkout.json).
 * L'area è il namespace di next-intl: useTranslations("checkout").
 * Per aggiungere un'area: crea il file in tutte le lingue e aggiungilo qui.
 */
export const NAMESPACES = [
  "nav",
  "preferences",
  "search",
  "cart",
  "footer",
  "hero",
  "product",
  "account",
  "checkout",
  "order",
  "pages",
  "store",
  "home",
  "quotes",
  "common",
  "bundle",
] as const

export type Namespace = (typeof NAMESPACES)[number]

export type Messages = Record<Namespace, Record<string, unknown>>

/** Tutte le traduzioni di una lingua, un oggetto per area. */
export const loadMessages = async (locale: Locale): Promise<Messages> => {
  const entries = await Promise.all(
    NAMESPACES.map(async (ns) => [ns, (await import(`../../messages/${locale}/${ns}.json`)).default] as const)
  )
  return Object.fromEntries(entries) as Messages
}
