/**
 * Paesi selezionabili nel selettore "Spedisci in", ricavati dalle region di Medusa.
 * Il paese decide region, valuta, IVA e spedizioni; la lingua è un'altra scelta
 * (docs/12-multistore-multilingua.md). Funzioni pure, testate in __tests__.
 */

export type RegionLike = {
  id: string
  name?: string | null
  currency_code?: string | null
  countries?: { iso_2?: string | null; display_name?: string | null; name?: string | null }[] | null
}

export type CountryOption = {
  countryCode: string
  label: string
  regionId: string
  currencyCode: string
}

export const buildCountryOptions = (regions: RegionLike[]): CountryOption[] => {
  const byCode = new Map<string, CountryOption>()

  for (const region of regions) {
    const currencyCode = (region.currency_code ?? "").toUpperCase()
    for (const country of region.countries ?? []) {
      const countryCode = country.iso_2?.trim().toLowerCase()
      if (!countryCode || byCode.has(countryCode)) {
        continue
      }
      const label = (country.display_name || country.name || countryCode.toUpperCase()).trim()
      byCode.set(countryCode, { countryCode, label, regionId: region.id, currencyCode })
    }
  }

  return [...byCode.values()].sort((a, b) => a.label.localeCompare(b.label))
}
