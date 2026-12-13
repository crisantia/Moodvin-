"use client"

import type { Locale } from "@/i18n/locales"
import { useCountryCode } from "@/lib/i18n/country-context"
import { preferencesSummary, type PreferencesSummary } from "@/lib/i18n/preferences-summary"
import type { CountryOption } from "@/lib/regions/country-options"
import { useLocale } from "next-intl"

/**
 * Paese scelto, lingua corrente e riepilogo "Italia · Italiano · €",
 * condivisi dal pannello dell'header e dal menu mobile.
 */
export function useCurrentPreferences(countries: CountryOption[]): {
  current: CountryOption | undefined
  locale: Locale
  summary: PreferencesSummary | undefined
} {
  const locale = useLocale() as Locale
  const countryCode = useCountryCode()
  const current = countries.find((c) => c.countryCode === countryCode.toLowerCase()) ?? countries[0]
  const summary = current
    ? preferencesSummary({
        countryCode: current.countryCode,
        countryLabel: current.label,
        currencyCode: current.currencyCode,
        locale,
      })
    : undefined

  return { current, locale, summary }
}
