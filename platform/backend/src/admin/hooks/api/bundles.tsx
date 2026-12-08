import { FetchError } from "@medusajs/js-sdk"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"
import type { BundlePricing } from "../../../utils/bundle/pricing"
import type { BundleStatus } from "../../../utils/bundle/rules"

/** Chiamate all'API Admin dei bundle "Spesso comprati insieme" (docs/adr/0004-bundle.md). */

export type AdminBundleItem = {
  id: string
  product_id: string
  variant_id: string | null
  quantity: number
  position: number
  is_main: boolean
  product?: { id: string; title: string; thumbnail: string | null; status: string } | null
  variant?: { id: string; title: string | null; sku: string | null } | null
}

export type AdminBundle = {
  id: string
  title: string
  active: boolean
  discount_type: "percentage" | "fixed"
  discount_value: number
  currency_code: string
  starts_at: string | null
  ends_at: string | null
  created_at: string
  status: BundleStatus
  items: AdminBundleItem[]
}

export type AdminBundleItemInput = {
  product_id: string
  variant_id?: string | null
  quantity: number
  is_main: boolean
}

export type AdminBundleInput = {
  title: string
  active: boolean
  discount_type: "percentage" | "fixed"
  discount_value: number
  currency_code?: string
  starts_at: string | null
  ends_at: string | null
  items: AdminBundleItemInput[]
}

export type AdminBundlesQuery = { q?: string; product_id?: string; limit?: number; offset?: number }

export type BundleFloorCheckResponse = {
  rows: {
    index: number
    product_id: string
    variant_id: string
    variant_title: string | null
    product_title: string | null
    price_eur: number | null
    is_cj: boolean
  }[]
  lines: { key: string; floor_unit: number | null; discounted_unit: number; breach: boolean; max_discount: number }[]
  requested: BundlePricing
  effective: BundlePricing
  breach: boolean
}

export const bundlesQueryKey = queryKeysFactory("bundles")

export const useBundles = (query: AdminBundlesQuery, enabled = true) =>
  useQuery<{ bundles: AdminBundle[]; count: number; limit: number; offset: number }, FetchError>({
    queryKey: bundlesQueryKey.list(query),
    queryFn: () => sdk.client.fetch("/admin/bundles", { query }),
    placeholderData: keepPreviousData,
    enabled,
  })

export const useSaveBundle = () => {
  const queryClient = useQueryClient()
  return useMutation<{ bundle: AdminBundle }, FetchError, { id?: string } & AdminBundleInput>({
    mutationFn: ({ id, ...body }) => sdk.client.fetch(id ? `/admin/bundles/${id}` : "/admin/bundles", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bundlesQueryKey.all }),
  })
}

export const useToggleBundle = () => {
  const queryClient = useQueryClient()
  return useMutation<{ bundle: AdminBundle }, FetchError, { id: string; active: boolean }>({
    mutationFn: ({ id, active }) => sdk.client.fetch(`/admin/bundles/${id}`, { method: "POST", body: { active } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bundlesQueryKey.all }),
  })
}

export const useDeleteBundle = () => {
  const queryClient = useQueryClient()
  return useMutation<{ id: string; deleted: boolean }, FetchError, string>({
    mutationFn: (id) => sdk.client.fetch(`/admin/bundles/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bundlesQueryKey.all }),
  })
}

/** Avviso pavimento CJ dal vivo mentre si modifica il bundle. */
export const useBundleFloorCheck = (body: Pick<AdminBundleInput, "discount_type" | "discount_value" | "items"> | null) =>
  useQuery<BundleFloorCheckResponse, FetchError>({
    queryKey: bundlesQueryKey.detail("floor-check", body ?? undefined),
    queryFn: () => sdk.client.fetch("/admin/bundles/check", { method: "POST", body: body! }),
    enabled: !!body && body.items.length > 0,
    placeholderData: keepPreviousData,
  })

/** Ricerca prodotti per il selettore (con varianti). */
export type PickerProduct = {
  id: string
  title: string
  thumbnail: string | null
  variants: { id: string; title: string | null; sku: string | null }[]
}

export const usePickerProducts = (q: string) =>
  useQuery<{ products: PickerProduct[] }, FetchError>({
    queryKey: ["bundle-product-picker", q],
    queryFn: () =>
      sdk.client.fetch("/admin/products", {
        query: { q: q || undefined, limit: 20, fields: "id,title,thumbnail,variants.id,variants.title,variants.sku" },
      }),
    placeholderData: keepPreviousData,
  })
