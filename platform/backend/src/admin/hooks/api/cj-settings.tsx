import { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CjSettingKey, CjSettingSource, CjSettingsView } from "../../../utils/cj/settings"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

/** Chiamate all'API Admin "Impostazioni CJ" (chiave API, sandbox, pagamento automatico…). */

export type { CjSettingKey, CjSettingSource, CjSettingsView }

export type CjSettingsResponse = {
  settings: CjSettingsView
  /** false = SETTINGS_ENCRYPTION_KEY mancante sul server: la chiave API non si salva dall'Admin. */
  encryption_available: boolean
  propagation_seconds: number
}

/** Corpo del salvataggio: campi da salvare e campi da riportare al valore del .env / predefinito. */
export type CjSettingsUpdateBody = {
  api_key?: string
  sandbox?: boolean
  auto_pay?: boolean
  logistic_name?: string | null
  from_country?: string
  qps?: number
  reset?: CjSettingKey[]
}

export type CjConnectionResult = {
  ok: true
  key_source: CjSettingSource
  sandbox: boolean
  auto_pay: boolean
  qps: number
  account: { open_id_present: boolean }
  token: { renewed: boolean; expires_at: string | null }
  quota: null
}

export const cjSettingsQueryKey = queryKeysFactory("cjSettings")

export const useCjSettings = () =>
  useQuery<CjSettingsResponse, FetchError>({
    queryKey: cjSettingsQueryKey.detail("settings"),
    queryFn: () => sdk.client.fetch("/admin/cj/settings"),
  })

export const useUpdateCjSettings = () => {
  const queryClient = useQueryClient()
  return useMutation<CjSettingsResponse & { changed: CjSettingKey[] }, FetchError, CjSettingsUpdateBody>({
    mutationFn: (body) => sdk.client.fetch("/admin/cj/settings", { method: "POST", body }),
    onSuccess: (data) => {
      queryClient.setQueryData(cjSettingsQueryKey.detail("settings"), data)
      // Catalogo, ordini e prezzi dipendono dalla chiave e dalle opzioni CJ.
      return queryClient.invalidateQueries({ queryKey: ["cj"] })
    },
  })
}

export const useTestCjConnection = () =>
  useMutation<CjConnectionResult, FetchError, void>({
    mutationFn: () => sdk.client.fetch("/admin/cj/settings/test-connection", { method: "POST" }),
  })
