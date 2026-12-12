"use server"

import { getCacheOptions } from "@/lib/data/cookies"
import { getSdk } from "@/lib/stores/context"

export type LowestPrices = Record<string, number | null>

type Response = { lowest: LowestPrices; products: LowestPrices }

/**
 * Prezzo più basso dei 30 giorni precedenti il prezzo attuale (direttiva
 * Omnibus), per variante o per prodotto. In caso di errore restituisce un
 * oggetto vuoto: le schede mostrano semplicemente il prezzo senza la riga.
 */
const fetchLowest = async (
  key: "variant_ids" | "product_ids",
  ids: string[],
  currencyCode: string
): Promise<Response | null> => {
  const unique = [...new Set(ids.filter(Boolean))].sort().slice(0, 100)
  if (!unique.length || !currencyCode) return null
  try {
    return await (await getSdk()).client.fetch<Response>("/store/price-history/lowest", {
      method: "GET",
      query: { [key]: unique.join(","), currency_code: currencyCode.toLowerCase(), days: 30 },
      next: { ...(await getCacheOptions("products")) },
    })
  } catch {
    return null
  }
}

export const getLowestPrices = async (variantIds: string[], currencyCode: string): Promise<LowestPrices> =>
  (await fetchLowest("variant_ids", variantIds, currencyCode))?.lowest ?? {}

export const getLowestPricesByProduct = async (productIds: string[], currencyCode: string): Promise<LowestPrices> =>
  (await fetchLowest("product_ids", productIds, currencyCode))?.products ?? {}
