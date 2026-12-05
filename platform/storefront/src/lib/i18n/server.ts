import "server-only"

import { COUNTRY_COOKIE, COUNTRY_HEADER } from "@/i18n/locales"
import { getStoreContext } from "@/lib/stores/context"
import { cookies, headers } from "next/headers"
import { cache } from "react"

/**
 * Paese della richiesta ("Spedisci in"): decide region, valuta, IVA e spedizioni.
 * Il middleware lo valida e lo passa in un header; fuori dal middleware si legge il
 * cookie, poi il paese predefinito del negozio. Calcolato una volta per richiesta.
 */
export const getCountryCode = cache(async (): Promise<string> => {
  try {
    const fromHeader = (await headers()).get(COUNTRY_HEADER)
    if (fromHeader) {
      return fromHeader.toLowerCase()
    }
    const fromCookie = (await cookies()).get(COUNTRY_COOKIE)?.value
    if (fromCookie) {
      return fromCookie.toLowerCase()
    }
  } catch {
    // fuori da una richiesta (build): paese predefinito
  }
  return (await getStoreContext()).defaultCountry
})
