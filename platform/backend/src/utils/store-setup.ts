/**
 * Regole pure per la configurazione del negozio (script setup-store).
 * Nessuna dipendenza da Medusa: si testano in __tests__/store-setup.unit.spec.ts.
 */

/**
 * Aliquote IVA ordinarie per paese (percentuale), aggiornate al 2026.
 * Fonte: Commissione europea, "VAT rates in the EU"; UK: HMRC.
 * Le aliquote ridotte (alimentari, libri…) si aggiungono per categoria quando servono.
 */
export const STANDARD_VAT_RATES: Record<string, number> = {
  it: 22,
  de: 19,
  fr: 20,
  es: 21,
  dk: 25,
  se: 25,
  gb: 20,
  at: 20,
  be: 21,
  nl: 21,
  pt: 23,
  ie: 23,
  ch: 8.1,
}

export type TaxRegionLike = {
  id: string
  country_code?: string | null
  province_code?: string | null
  tax_rates?: ({ is_default?: boolean | null } | null)[] | null
}

export type TaxRateToCreate = {
  tax_region_id: string
  name: string
  code: string
  rate: number
  is_default: true
}

/**
 * Aliquote predefinite da creare: una per ogni regione fiscale di paese
 * (non di provincia) che non ne ha ancora una e per cui conosciamo l'aliquota.
 * Idempotente: rilanciato, non crea doppioni né sovrascrive aliquote già impostate.
 */
export const missingDefaultTaxRates = (regions: TaxRegionLike[]): TaxRateToCreate[] =>
  regions.flatMap((region) => {
    const country = region.country_code?.toLowerCase()
    if (!country || region.province_code) return []
    if ((region.tax_rates ?? []).some((rate) => rate?.is_default)) return []
    const rate = STANDARD_VAT_RATES[country]
    if (rate === undefined) return []
    return [
      {
        tax_region_id: region.id,
        name: `IVA ${country.toUpperCase()} ${rate}%`,
        code: `VAT-${country.toUpperCase()}`,
        rate,
        is_default: true as const,
      },
    ]
  })

/** Paesi delle regioni fiscali senza aliquota nota: da configurare a mano. */
export const unknownVatCountries = (regions: TaxRegionLike[]): string[] =>
  regions
    .map((r) => r.country_code?.toLowerCase())
    .filter((c): c is string => !!c && STANDARD_VAT_RATES[c] === undefined)

/** Elementi di `wanted` che mancano in `current` (per collegamenti idempotenti). */
export const missingIds = (wanted: string[], current: string[]): string[] => {
  const have = new Set(current)
  return [...new Set(wanted)].filter((id) => !have.has(id))
}
