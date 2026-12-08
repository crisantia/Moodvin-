"use server"

import { getCacheOptions } from "@/lib/data/cookies"
import type { ProductOffer } from "@/lib/products/offer-badges"
import { getSdk } from "@/lib/stores/context"

export type ProductOffers = Record<string, ProductOffer[]>

/**
 * Offerte delle promozioni automatiche per prodotto ("3x2", "-20%"), da
 * GET /store/offers. In cache con l'etichetta "products" (il backend la svuota
 * quando cambiano promozioni e campagne) più la scadenza di sicurezza: copre
 * anche l'inizio e la fine delle campagne. In caso di errore: nessuna offerta.
 */
export const getProductOffers = async (
  productIds: string[],
  context: { currencyCode: string; regionId?: string; countryCode?: string }
): Promise<ProductOffers> => {
  const unique = [...new Set(productIds.filter(Boolean))].sort().slice(0, 100)
  if (!unique.length) return {}
  try {
    const { offers } = await (await getSdk()).client.fetch<{ offers: ProductOffers }>("/store/offers", {
      method: "GET",
      query: {
        product_ids: unique.join(","),
        currency_code: context.currencyCode.toLowerCase(),
        ...(context.regionId ? { region_id: context.regionId } : {}),
        ...(context.countryCode ? { country_code: context.countryCode.toLowerCase() } : {}),
      },
      next: { ...(await getCacheOptions("products")) },
    })
    return offers ?? {}
  } catch {
    return {}
  }
}
