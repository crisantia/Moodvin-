import { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { AdminStripeSettingsResponse, StripeSettingsHistoryEntry } from "../../../api/admin/stripe/settings/helpers"
import type { StripeAccountCheck } from "../../../utils/stripe/client"
import type { StripeSettingKey, StripeSettingSource, StripeSettingsView } from "../../../utils/stripe/settings"
import { sdk } from "../../lib/client"
import type { StripeBadge } from "../../lib/stripe-keys"
import { queryKeysFactory } from "../../lib/query-key-factory"

/** Chiamate all'API Admin "Impostazioni → Stripe" (chiavi, webhook, metodi, loghi). */

export type { StripeSettingKey, StripeSettingSource, StripeSettingsView, StripeSettingsHistoryEntry }
export type StripeSettingsResponse = AdminStripeSettingsResponse

/** Corpo del salvataggio: campi da salvare, campi da riportare al .env e versione letta. */
export type StripeSettingsUpdateBody = {
  secret_key?: string
  publishable_key?: string
  webhook_secret?: string
  automatic_payment_methods?: boolean
  payment_badges?: StripeBadge[] | null
  reset?: StripeSettingKey[]
  version?: string
}

export type StripeConnectionResult = StripeAccountCheck & { key_source: "request" | "admin" | "env" }

export const stripeSettingsQueryKey = queryKeysFactory("stripeSettings")

export const useStripeSettings = () =>
  useQuery<StripeSettingsResponse, FetchError>({
    queryKey: stripeSettingsQueryKey.detail("settings"),
    queryFn: () => sdk.client.fetch("/admin/stripe/settings"),
  })

export const useUpdateStripeSettings = () => {
  const queryClient = useQueryClient()
  return useMutation<StripeSettingsResponse & { changed: StripeSettingKey[] }, FetchError, StripeSettingsUpdateBody>({
    mutationFn: (body) => sdk.client.fetch("/admin/stripe/settings", { method: "POST", body }),
    onSuccess: (data) => {
      queryClient.setQueryData(stripeSettingsQueryKey.detail("settings"), data)
    },
    onError: (error) => {
      // 409: qualcun altro ha salvato nel frattempo, si ricarica la versione attuale.
      if (error.status === 409) return queryClient.invalidateQueries({ queryKey: stripeSettingsQueryKey.all })
    },
  })
}

/** Senza chiave prova quella salvata; con una chiave nuova la prova prima di salvarla. */
export const useTestStripeConnection = () =>
  useMutation<StripeConnectionResult, FetchError, { secret_key?: string }>({
    mutationFn: (body) => sdk.client.fetch("/admin/stripe/settings/test-connection", { method: "POST", body }),
  })
