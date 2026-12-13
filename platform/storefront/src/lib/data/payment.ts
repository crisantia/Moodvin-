"use server"

import { getSdk } from "@/lib/stores/context"
import { getAuthHeaders, getCacheOptions } from "@/lib/data/cookies"
import { HttpTypes } from "@medusajs/types"
import { configuredPaymentBadges, type PaymentBadge, resolvePaymentBadges } from "@/lib/payments/methods"
import { configuredBadgesFrom, filterAvailableProviderIds } from "@/lib/payments/config"
import { getPaymentConfig } from "@/lib/data/payment-config"

/**
 * Metodi di pagamento della regione per il checkout. Stripe nativo si toglie se
 * non è configurato (GET /store/payment-config): meglio nessun metodo che uno
 * che si rompe al pagamento.
 */
export const listCartPaymentMethods = async (regionId: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("payment_providers")),
  }

  const sdk = await getSdk()
  const [config, providers] = await Promise.all([
    getPaymentConfig(),
    sdk.client
      .fetch<HttpTypes.StorePaymentProviderListResponse>(`/store/payment-providers`, {
        method: "GET",
        query: { region_id: regionId },
        headers,
        next,
      })
      .then(({ payment_providers }) => payment_providers)
      .catch(() => null),
  ])

  return providers ? filterAvailableProviderIds(providers, config, process.env.NEXT_PUBLIC_STRIPE_KEY) : null
}

/**
 * Loghi "pagamenti accettati" per footer e carrello: provider attivi in almeno una
 * regione (Stripe solo se configurato), filtrati da resolvePaymentBadges. Loghi
 * scelti in Admin → Impostazioni → Stripe, altrimenti NEXT_PUBLIC_PAYMENT_BADGES.
 * Cache con i tag "regions" e "payment-config", che il backend invalida quando
 * cambiano. In caso di errore nessun logo: meglio niente che un logo non vero.
 */
export const getAcceptedPaymentBadges = async (): Promise<PaymentBadge[]> => {
  const next = {
    ...(await getCacheOptions("regions")),
  }

  const configPromise = getPaymentConfig()
  const regions = await (await getSdk()).client
    .fetch<{ regions: HttpTypes.StoreRegion[] }>(`/store/regions`, {
      method: "GET",
      query: { fields: "id,*payment_providers", limit: 100 },
      next,
    })
    .then(({ regions }) => regions)
    .catch(() => [])

  const config = await configPromise
  const providerIds = regions.flatMap((region) =>
    (region.payment_providers ?? []).filter((p) => p.is_enabled !== false).map((p) => p.id)
  )
  const available = filterAvailableProviderIds(
    [...new Set(providerIds)].map((id) => ({ id })),
    config,
    process.env.NEXT_PUBLIC_STRIPE_KEY
  ).map((p) => p.id)
  return resolvePaymentBadges(available, configuredBadgesFrom(config, configuredPaymentBadges()))
}
