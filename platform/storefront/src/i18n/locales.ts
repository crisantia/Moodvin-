/**
 * Lingue del negozio e regole di scelta di lingua e paese.
 * Modulo puro (nessun import di Next.js): lo usano middleware, server e browser,
 * e si testa senza runtime. Vedi docs/12-multistore-multilingua.md.
 *
 * Lingua e paese sono scelte separate:
 * - la lingua sta nell'URL (/it/…, /de/…) e decide i testi;
 * - il paese sta in un cookie e decide region, valuta, IVA e spedizioni.
 */
import { LOCALES, type Locale } from "../lib/stores/registry"

export { LOCALES, type Locale }

export const DEFAULT_LOCALE: Locale = "it"

/** Cookie con la lingua scelta dal cliente (nome standard di next-intl). */
export const LOCALE_COOKIE = "NEXT_LOCALE"
/** Cookie con il paese scelto ("Spedisci in"). */
export const COUNTRY_COOKIE = "_zampilo_country"
/** Header interni passati dal middleware alle pagine. */
export const LOCALE_HEADER = "x-zampilo-locale"
export const COUNTRY_HEADER = "x-zampilo-country"

/** Nome di ogni lingua scritto nella lingua stessa (selettore lingua). */
export const LOCALE_LABELS: Record<Locale, string> = {
  it: "Italiano",
  fr: "Français",
  de: "Deutsch",
  es: "Español",
  en: "English",
}

/** Tag BCP 47 per <html lang>, hreflang e Translation Module di Medusa. */
export const LOCALE_TAGS: Record<Locale, string> = {
  it: "it-IT",
  fr: "fr-FR",
  de: "de-DE",
  es: "es-ES",
  en: "en-US",
}

/** Lingua suggerita per un paese; i paesi non elencati usano l'inglese. */
const COUNTRY_DEFAULT_LOCALE: Record<string, Locale> = {
  it: "it",
  sm: "it",
  va: "it",
  fr: "fr",
  be: "fr",
  lu: "fr",
  mc: "fr",
  de: "de",
  at: "de",
  ch: "de",
  li: "de",
  es: "es",
  ad: "es",
}

export const isLocale = (value: unknown, allowed: readonly Locale[] = LOCALES): value is Locale =>
  typeof value === "string" && (allowed as readonly string[]).includes(value)

export const suggestedLocaleForCountry = (
  countryCode: string,
  allowed: readonly Locale[] = LOCALES
): Locale | undefined => {
  const locale = COUNTRY_DEFAULT_LOCALE[countryCode.toLowerCase()] ?? "en"
  return isLocale(locale, allowed) ? locale : undefined
}

/** Lingue dell'header Accept-Language, in ordine di preferenza (solo la parte prima del "-"). */
export const parseAcceptLanguage = (header: string | null | undefined): string[] =>
  (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";")
      const q = params.find((p) => p.trim().startsWith("q="))
      return { lang: tag.trim().toLowerCase().split("-")[0], q: q ? Number(q.trim().slice(2)) : 1 }
    })
    .filter(({ lang, q }) => lang && lang !== "*" && !Number.isNaN(q) && q > 0)
    .sort((a, b) => b.q - a.q)
    .map(({ lang }) => lang)

/**
 * Lingua per una richiesta senza lingua nell'URL, in ordine:
 * scelta salvata → lingua suggerita dal paese scelto → lingua del browser → predefinita del negozio.
 */
export const resolveLocale = ({
  cookieLocale,
  countryCode,
  acceptLanguage,
  allowed,
  fallback,
}: {
  cookieLocale?: string | null
  countryCode?: string | null
  acceptLanguage?: string | null
  allowed: readonly Locale[]
  fallback: Locale
}): Locale => {
  if (isLocale(cookieLocale, allowed)) {
    return cookieLocale
  }
  if (countryCode) {
    const suggested = suggestedLocaleForCountry(countryCode, allowed)
    if (suggested && countryCode.toLowerCase() in COUNTRY_DEFAULT_LOCALE) {
      return suggested
    }
  }
  const fromBrowser = parseAcceptLanguage(acceptLanguage).find((lang) => isLocale(lang, allowed))
  if (fromBrowser && isLocale(fromBrowser, allowed)) {
    return fromBrowser
  }
  return fallback
}

/** Paese valido per la richiesta: quello salvato se il negozio vende lì, altrimenti il predefinito. */
export const resolveCountry = ({
  cookieCountry,
  available,
  fallback,
}: {
  cookieCountry?: string | null
  available: readonly string[]
  fallback: string
}): string => {
  const code = cookieCountry?.toLowerCase()
  if (code && available.includes(code)) {
    return code
  }
  return available.includes(fallback) ? fallback : available[0] ?? fallback
}

/**
 * Come interpretare il primo segmento dell'URL:
 * - "locale": è una lingua (/it/…, /de/…);
 * - "legacy-country": è un paese ma non una lingua (/dk/…, /gb/…), cioè un vecchio
 *   indirizzo con il paese nell'URL: si salva il paese e si reindirizza alla lingua;
 * - "none": nessuna lingua né paese (/, /store, …): si aggiunge la lingua.
 * "it", "fr", "de", "es" sono sia lingue sia paesi: vincono come lingue,
 * così i vecchi indirizzi /it/… restano validi.
 */
export const classifyFirstSegment = (
  segment: string | undefined,
  allowed: readonly Locale[],
  countries: readonly string[]
): { kind: "locale"; locale: Locale } | { kind: "legacy-country"; countryCode: string } | { kind: "none" } => {
  const value = segment?.toLowerCase()
  if (isLocale(value, allowed)) {
    return { kind: "locale", locale: value }
  }
  if (value && countries.includes(value)) {
    return { kind: "legacy-country", countryCode: value }
  }
  return { kind: "none" }
}

/** Percorso senza il primo segmento indicato: "/it/products/x" → "/products/x", "/it" → "". */
export const stripFirstSegment = (pathname: string, segment: string): string => {
  const prefix = `/${segment.toLowerCase()}`
  const lower = pathname.toLowerCase()
  if (lower === prefix) {
    return ""
  }
  if (lower.startsWith(`${prefix}/`)) {
    return pathname.slice(prefix.length)
  }
  return pathname === "/" ? "" : pathname
}

/**
 * Percorso di ritorno sicuro dopo un cambio di paese o lingua: solo percorsi
 * interni ("/products/x"), mai URL esterni o "//altro-sito" (open redirect).
 */
export const safeReturnPath = (path: string | null | undefined): string => {
  const value = (path ?? "").trim()
  if (!value || value === "/") {
    return ""
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\r\n]/.test(value)) {
    return ""
  }
  return value
}
