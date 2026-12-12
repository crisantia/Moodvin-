import { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { StoreFlags } from "../../../utils/store-settings"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

/** Chiamate all'API Admin "Impostazioni negozio". */

export type { StoreFlags }

export const storeSettingsQueryKey = queryKeysFactory("storeSettings")

export const useStoreSettings = () =>
  useQuery<{ flags: StoreFlags }, FetchError>({
    queryKey: storeSettingsQueryKey.detail("flags"),
    queryFn: () => sdk.client.fetch("/admin/store-settings"),
  })

export const useUpdateStoreSettings = () => {
  const queryClient = useQueryClient()
  return useMutation<{ flags: StoreFlags }, FetchError, Partial<StoreFlags>>({
    mutationFn: (body) => sdk.client.fetch("/admin/store-settings", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: storeSettingsQueryKey.all }),
  })
}
