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

/** Da dove partirebbe la merce: magazzini con giacenza e paese scelto verso l'Italia. */
export type CjOrigin = { ships_from: string | null; warehouses: { country_code: string; stock: number }[] }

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

export type CjImportResult = {
  product_id: string
  created: boolean
  categories: { id: string; name: string }[]
  category_auto: boolean
  cj_category: string | null
  collection_id: string | null
  updated: boolean
}

export type CjImportInput = {
  pid: string
  status?: "draft" | "published"
  category_ids?: string[]
  collection_id?: string | null
  auto_category?: boolean
}

export type StoreCategoryOption = { id: string; label: string }
export type StoreCollectionOption = { id: string; title: string }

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

/**
 * Da dove partirebbe la merce di un prodotto, solo su richiesta (10 punti di quota CJ).
 * Scheda e anteprima condividono la stessa chiave: chiesto una volta, si vede ovunque
 * senza nuove chiamate. Anche il backend lo ricorda 6 ore.
 */
export const useCjOrigin = (pid: string, enabled: boolean) =>
  useQuery<CjOrigin | null, FetchError>({
    queryKey: ["cj", "origin", pid],
    queryFn: async () =>
      (
        await sdk.client.fetch<{ origins: Record<string, CjOrigin | null> }>("/admin/cj/catalog/origins", {
          query: { pids: pid },
        })
      ).origins[pid] ?? null,
    enabled,
    staleTime: 6 * 60 * 60 * 1000,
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
  return useMutation<CjImportResult, FetchError, CjImportInput>({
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

/** Categorie del negozio per la scelta all'importazione ("Padre › Figlia"). */
export const useStoreCategoryOptions = (enabled: boolean) =>
  useQuery<StoreCategoryOption[], FetchError>({
    queryKey: ["cj", "store-categories"],
    queryFn: async () => {
      const { product_categories } = await sdk.admin.productCategory.list({
        limit: 500,
        fields: "id,name,parent_category.name",
      })
      return product_categories
        .map((c) => ({
          id: c.id,
          label: c.parent_category?.name ? `${c.parent_category.name} › ${c.name}` : c.name,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, "it"))
    },
    enabled,
    staleTime: 60_000,
  })

/** Collezioni del negozio (es. "Featured" mostrata in home). */
export const useStoreCollectionOptions = (enabled: boolean) =>
  useQuery<StoreCollectionOption[], FetchError>({
    queryKey: ["cj", "store-collections"],
    queryFn: async () => {
      const { collections } = await sdk.admin.productCollection.list({ limit: 200, fields: "id,title" })
      return collections.map((c) => ({ id: c.id, title: c.title })).sort((a, b) => a.title.localeCompare(b.title, "it"))
    },
    enabled,
    staleTime: 60_000,
  })

