"use server"

import { getSdk } from "@/lib/stores/context"
import { getAuthHeaders, getCacheOptions } from "@/lib/data/cookies"
import { HttpTypes } from "@medusajs/types"
import { configuredPaymentBadges, type PaymentBadge, resolvePaymentBadges } from "@/lib/payments/methods"

// Shipping actions
export const listCartPaymentMethods = async (regionId: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("payment_providers")),
  }

  return (await getSdk()).client
    .fetch<HttpTypes.StorePaymentProviderListResponse>(
      `/store/payment-providers`,
      {
        method: "GET",
        query: { region_id: regionId },
        headers,
        next,
      }
    )
    .then(({ payment_providers }) => payment_providers)
    .catch(() => {
      return null
    })
}

/**
 * Loghi "pagamenti accettati" per footer e carrello: provider attivi in almeno una
 * regione, filtrati da resolvePaymentBadges. Cache con il tag "regions", che il
 * backend invalida quando una regione cambia (es. Stripe aggiunto dall'Admin).
 * In caso di errore nessun logo: meglio niente che un logo non vero.
 */
export const getAcceptedPaymentBadges = async (): Promise<PaymentBadge[]> => {
  const next = {
    ...(await getCacheOptions("regions")),
  }

  const regions = await (await getSdk()).client
    .fetch<{ regions: HttpTypes.StoreRegion[] }>(`/store/regions`, {
      method: "GET",
      query: { fields: "id,*payment_providers", limit: 100 },
      next,
    })
    .then(({ regions }) => regions)
    .catch(() => [])

  const providerIds = regions.flatMap((region) =>
    (region.payment_providers ?? []).filter((p) => p.is_enabled !== false).map((p) => p.id)
  )
  return resolvePaymentBadges([...new Set(providerIds)], configuredPaymentBadges())
}
