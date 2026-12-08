"use server"

import type { StoreBundle } from "@/lib/bundles/bundles"
import { getAuthHeaders, getCacheTag } from "@/lib/data/cookies"
import { getOrSetCart } from "@/lib/data/cart"
import { getRegion } from "@/lib/data/regions"
import { getCountryCode } from "@/lib/i18n/server"
import { getSdk } from "@/lib/stores/context"
import medusaError from "@/lib/util/medusa-error"
import { revalidateTag } from "next/cache"

/**
 * Bundle "Spesso comprati insieme" che contengono il prodotto, con i prezzi della
 * region e del paese correnti (e del cliente, per i listini B2B). Lista vuota se
 * i bundle sono spenti o in caso di errore: la pagina prodotto resta com'è.
 * Niente cache: un bundle modificato nell'Admin si vede subito.
 */
export const getBundlesForProduct = async (productId: string): Promise<StoreBundle[]> => {
  try {
    const countryCode = await getCountryCode()
    const region = await getRegion(countryCode)
    if (!region) return []
    const { bundles } = await (await getSdk()).client.fetch<{ bundles: StoreBundle[] }>("/store/bundles", {
      method: "GET",
      query: { product_id: productId, region_id: region.id, country_code: countryCode.toLowerCase() },
      headers: { ...(await getAuthHeaders()) },
      cache: "no-store",
    })
    return bundles ?? []
  } catch {
    return []
  }
}

/** "Aggiungi tutti al carrello": righe del bundle con lo sconto (calcolato dal backend). */
export const addBundleToCart = async ({
  bundleId,
  variants,
  countryCode,
}: {
  bundleId: string
  /** Variante proposta per ogni articolo: { bundle_item_id: variant_id }. */
  variants: Record<string, string>
  countryCode: string
}) => {
  const cart = await getOrSetCart(countryCode)
  if (!cart) throw new Error("Error retrieving or creating cart")

  await (await getSdk()).client
    .fetch(`/store/carts/${cart.id}/bundles`, {
      method: "POST",
      body: { bundle_id: bundleId, quantity: 1, variants },
      headers: { ...(await getAuthHeaders()) },
    })
    .then(async () => {
      revalidateTag(await getCacheTag("fulfillment"), { expire: 0 })
      revalidateTag(await getCacheTag("carts"), { expire: 0 })
    })
    .catch(medusaError)
}
