import { getRequestConfig } from "next-intl/server"
import { headers } from "next/headers"
import { DEFAULT_LOCALE, isLocale, LOCALE_HEADER, type Locale } from "./locales"
import { loadMessages } from "./messages"

/**
 * Lingua e traduzioni di ogni richiesta (next-intl).
 * La lingua arriva dal segmento [locale] dell'URL; per le pagine fuori da [locale]
 * (not-found, route speciali) dall'header che il middleware imposta sempre.
 */
export default getRequestConfig(async ({ requestLocale }) => {
  let locale: Locale | undefined
  const fromSegment = await requestLocale

  if (isLocale(fromSegment)) {
    locale = fromSegment
  } else {
    try {
      const fromHeader = (await headers()).get(LOCALE_HEADER)
      locale = isLocale(fromHeader) ? fromHeader : undefined
    } catch {
      locale = undefined
    }
  }

  const resolved = locale ?? DEFAULT_LOCALE

  return {
    locale: resolved,
    messages: await loadMessages(resolved),
  }
})
