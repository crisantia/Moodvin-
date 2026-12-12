import { FetchError } from "@medusajs/js-sdk"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/client"
import type { CategoryRuleOverride, MarginBreakdown, PricingSettings } from "../../lib/cj-pricing"
import { queryKeysFactory } from "../../lib/query-key-factory"

/** Chiamate all'API Admin "Prezzi e margini" delle varianti CJ. */

export type CjPricingRow = {
  cj_variant_id: string
  cj_vid: string
  product_id: string | null
  product_title: string
  product_status: string | null
  thumbnail: string | null
  variant_id: string | null
  variant_title: string | null
  sku: string | null
  category_ids: string[]
  cost_usd: number
  shipping_usd: number | null
  shipping_logistic: string | null
  shipping_checked_at: string | null
  landed_cost_eur: number
  price_eur: number | null
  manual_price: boolean
  source: "manual" | "global" | `category:${string}`
  category_rule: { category_id: string; name: string; settings: CategoryRuleOverride } | null
  margin: MarginBreakdown | null
  rule_price_eur: number
  b2b_price_eur: number | null
  b2b_target_eur: number | null
  stock: number | null
}

export type CjCategoryRule = {
  id: string
  category_id: string
  settings: CategoryRuleOverride
  active: boolean
  category?: { id: string; name: string; parent_category_id: string | null } | null
}

export type CjCategoryRuleInput = { category_id?: string; settings?: CategoryRuleOverride; active?: boolean }

export type CjPricingVariantsQuery = {
  q?: string
  only_low_margin?: boolean
  product_id?: string
  limit?: number
  offset?: number
}

export type CjPricingVariantsResponse = {
  variants: CjPricingRow[]
  count: number
  offset: number
  limit: number
  settings: PricingSettings
}

export type CjShippingResult = { products: number; updated: number; calls: number; failed: number; quota_exhausted: boolean }

export const cjPricingQueryKey = queryKeysFactory("cjPricing")

export const useCjPricingSettings = () =>
  useQuery<{ settings: PricingSettings }, FetchError>({
    queryKey: cjPricingQueryKey.detail("settings"),
    queryFn: () => sdk.client.fetch("/admin/cj/pricing/settings"),
  })

export const useSaveCjPricingSettings = () => {
  const queryClient = useQueryClient()
  return useMutation<{ settings: PricingSettings }, FetchError, Partial<PricingSettings>>({
    mutationFn: (body) => sdk.client.fetch("/admin/cj/pricing/settings", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjPricingQueryKey.all }),
  })
}

export const useCjPricingVariants = (query: CjPricingVariantsQuery, enabled = true) =>
  useQuery<CjPricingVariantsResponse, FetchError>({
    queryKey: cjPricingQueryKey.list(query),
    queryFn: () => sdk.client.fetch("/admin/cj/pricing/variants", { query }),
    placeholderData: keepPreviousData,
    enabled,
  })

export const useUpdateCjPrices = () => {
  const queryClient = useQueryClient()
  return useMutation<{ updated: number; b2b_updated: number }, FetchError, { variant_id: string; amount: number }[]>({
    mutationFn: (updates) => sdk.client.fetch("/admin/cj/pricing/prices", { method: "POST", body: { updates } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjPricingQueryKey.all }),
  })
}

export const useApplyCjPriceRule = () => {
  const queryClient = useQueryClient()
  return useMutation<
    { updated: number; b2b_updated: number; skipped_manual: number },
    FetchError,
    { variant_ids: string[]; override_manual?: boolean }
  >({
    mutationFn: (body) => sdk.client.fetch("/admin/cj/pricing/apply-rule", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjPricingQueryKey.all }),
  })
}

export const useRefreshCjShipping = () => {
  const queryClient = useQueryClient()
  return useMutation<CjShippingResult, FetchError, { variant_ids?: string[]; limit?: number; force?: boolean }>({
    mutationFn: (body) => sdk.client.fetch("/admin/cj/pricing/shipping", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjPricingQueryKey.all }),
  })
}

export const useSyncCjB2b = () => {
  const queryClient = useQueryClient()
  return useMutation<{ b2b_updated: number }, FetchError, void>({
    mutationFn: () => sdk.client.fetch("/admin/cj/pricing/b2b/sync", { method: "POST", body: {} }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjPricingQueryKey.all }),
  })
}

export const useCjCategoryRules = () =>
  useQuery<{ category_rules: CjCategoryRule[] }, FetchError>({
    queryKey: cjPricingQueryKey.detail("category-rules"),
    queryFn: () => sdk.client.fetch("/admin/cj/pricing/category-rules"),
  })

export const useSaveCjCategoryRule = () => {
  const queryClient = useQueryClient()
  return useMutation<{ category_rule: CjCategoryRule }, FetchError, { id?: string } & CjCategoryRuleInput>({
    mutationFn: ({ id, ...body }) =>
      sdk.client.fetch(id ? `/admin/cj/pricing/category-rules/${id}` : "/admin/cj/pricing/category-rules", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjPricingQueryKey.all }),
  })
}

export const useDeleteCjCategoryRule = () => {
  const queryClient = useQueryClient()
  return useMutation<unknown, FetchError, string>({
    mutationFn: (id) => sdk.client.fetch(`/admin/cj/pricing/category-rules/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cjPricingQueryKey.all }),
  })
}

export type StoreCategory = { id: string; name: string; parent_category_id: string | null }

/** Categorie del negozio per il selettore (tutte, con il padre per mostrare il percorso). */
export const useStoreCategories = () =>
  useQuery<StoreCategory[], FetchError>({
    queryKey: ["cjPricing", "store-categories"],
    queryFn: async () => {
      const { product_categories } = await sdk.admin.productCategory.list({
        limit: 1000,
        fields: "id,name,parent_category_id",
      })
      return product_categories.map((c) => ({ id: c.id, name: c.name, parent_category_id: c.parent_category_id ?? null }))
    },
    staleTime: 60_000,
  })
