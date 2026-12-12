import { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

export type CjOrderStatus = "pending" | "created" | "paid" | "shipped" | "delivered" | "cancelled" | "failed"

export type AdminCjOrder = {
  id: string
  order_number: string
  cj_order_id: string | null
  status: CjOrderStatus
  cj_status: string | null
  logistic_name: string | null
  tracking_number: string | null
  fulfillment_id: string | null
  attempts: number
  last_error: string | null
  sandbox: boolean
  created_at: string
  updated_at: string
  order?: { id: string; display_id: number } | null
}

export type AdminCjOrdersResponse = { cj_orders: AdminCjOrder[]; count: number; offset: number; limit: number }
export type CjOrdersQuery = { limit?: number; offset?: number; status?: CjOrderStatus; order_number?: string }

export const cjOrdersQueryKey = queryKeysFactory("cjOrders")

export const useCjOrders = (query: CjOrdersQuery) =>
  useQuery<AdminCjOrdersResponse, FetchError>({
    queryKey: cjOrdersQueryKey.list(query),
    queryFn: () => sdk.client.fetch<AdminCjOrdersResponse>("/admin/cj/orders", { query }),
  })

export const useRetryCjOrder = () => {
  const queryClient = useQueryClient()
  return useMutation<unknown, FetchError, string>({
    mutationFn: (id) => sdk.client.fetch(`/admin/cj/orders/${id}/retry`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjOrdersQueryKey.all }),
  })
}

export type CjOrderSyncSummary = { synced: number; syncErrors: number; retried: number; retryErrors: number }

export const useSyncCjOrders = () => {
  const queryClient = useQueryClient()
  return useMutation<{ summary: CjOrderSyncSummary }, FetchError, void>({
    mutationFn: () => sdk.client.fetch("/admin/cj/orders/sync", { method: "POST", body: {} }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjOrdersQueryKey.all }),
  })
}
