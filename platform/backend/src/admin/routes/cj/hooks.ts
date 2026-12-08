import { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/client"

/** Chiamate all'API Admin CJ per la pagina CJdropshipping (prodotti). */

export type CjCatalogItem = {
  id: string
  name: string
  image: string | null
  price_usd: number | null
  stock: number | null
}

export type CjCatalogResponse = { products: CjCatalogItem[]; page: number; total: number; total_pages: number }

export type CjImportedProduct = {
  id: string
  cj_pid: string
  name: string
  from_country_code: string
  last_synced_at: string | null
  created_at: string
  variants_count: number
  stock: number
  product_id: string | null
}

export type CjImportResult = { product_id: string; created: boolean }

export type CjSyncResult = {
  checked: number
  updated: number
  failed: number
  without_inventory_level: number
  quota_exhausted: boolean
  done: boolean
}

const keys = {
  catalog: (q: string, page: number) => ["cj", "catalog", q, page] as const,
  imported: ["cj", "imported-products"] as const,
}

export const useCjCatalog = (q: string, page: number, enabled: boolean) =>
  useQuery<CjCatalogResponse, FetchError>({
    queryKey: keys.catalog(q, page),
    queryFn: () =>
      sdk.client.fetch<CjCatalogResponse>("/admin/cj/catalog", { query: { q: q || undefined, page, size: 20 } }),
    enabled,
    retry: false,
  })

export const useCjImportedProducts = () =>
  useQuery<{ products: CjImportedProduct[]; count: number }, FetchError>({
    queryKey: keys.imported,
    queryFn: () => sdk.client.fetch("/admin/cj/products", { query: { limit: 50 } }),
    retry: false,
  })

export const useCjImportProduct = () => {
  const queryClient = useQueryClient()
  return useMutation<CjImportResult, FetchError, { pid: string; status?: "draft" | "published" }>({
    mutationFn: (body) => sdk.client.fetch("/admin/cj/products/import", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.imported }),
  })
}

export const useCjSyncInventory = () => {
  const queryClient = useQueryClient()
  return useMutation<CjSyncResult, FetchError, void>({
    mutationFn: () => sdk.client.fetch("/admin/cj/products/sync-inventory", { method: "POST", body: { limit: 100 } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.imported }),
  })
}
