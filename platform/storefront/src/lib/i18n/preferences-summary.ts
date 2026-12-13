/**
 * Riepilogo "Paese · Lingua · Valuta" mostrato nell'header e nel menu mobile
 * (es. "Italia · Italiano · €"). Funzioni pure: niente Next.js, testate in __tests__.
 *
 * - Il nome del paese si scrive nella lingua della pagina (Intl.DisplayNames),
 *   con ripiego sull'etichetta di Medusa se il browser/Node non lo conosce.
 * - La lingua si scrive nella lingua stessa (come nel selettore).
 * - La valuta si mostra col simbolo breve (€, CHF, £…).
 */
import { LOCALE_LABELS, LOCALE_TAGS, type Locale } from "../../i18n/locales"

export type PreferencesSummary = {
  country: string
  language: string
  currency: string
}

/** Nome del paese nella lingua indicata; se non disponibile usa `fallback`. */
export const countryDisplayName = (countryCode: string, locale: Locale, fallback?: string): string => {
  const code = countryCode.trim().toUpperCase()
  try {
    const name = new Intl.DisplayNames([LOCALE_TAGS[locale]], { type: "region", fallback: "none" }).of(code)
    if (name) return name
  } catch {
    // codice non valido o Intl senza dati: si usa il ripiego
  }
  return fallback?.trim() || code
}

/** Simbolo breve della valuta ("EUR" → "€"); il codice se il simbolo non esiste. */
export const currencySymbol = (currencyCode: string, locale: Locale): string => {
  const code = currencyCode.trim().toUpperCase()
  try {
    const part = new Intl.NumberFormat(LOCALE_TAGS[locale], {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((p) => p.type === "currency")
    if (part?.value) return part.value
  } catch {
    // codice valuta non valido
  }
  return code
}

export const preferencesSummary = ({
  countryCode,
  countryLabel,
  currencyCode,
  locale,
}: {
  countryCode: string
  /** Etichetta di Medusa (display_name), usata solo come ripiego. */
  countryLabel?: string
  currencyCode: string
  locale: Locale
}): PreferencesSummary => ({
  country: countryDisplayName(countryCode, locale, countryLabel),
  language: LOCALE_LABELS[locale],
  currency: currencySymbol(currencyCode, locale),
})

/** "Italia · Italiano · €" */
export const formatPreferencesSummary = (summary: PreferencesSummary): string =>
  [summary.country, summary.language, summary.currency].join(" · ")
