import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { bundleStatus } from "../../../utils/bundle/rules"

/** Campi del bundle per l'Admin (prodotti e varianti tramite i link in sola lettura). */
export const ADMIN_BUNDLE_FIELDS = [
  "id",
  "title",
  "active",
  "discount_type",
  "discount_value",
  "currency_code",
  "starts_at",
  "ends_at",
  "created_at",
  "updated_at",
  "items.id",
  "items.product_id",
  "items.variant_id",
  "items.quantity",
  "items.position",
  "items.is_main",
  "items.product.id",
  "items.product.title",
  "items.product.thumbnail",
  "items.product.status",
  "items.variant.id",
  "items.variant.title",
  "items.variant.sku",
]

type GraphBundle = {
  id: string
  active: boolean
  starts_at?: string | Date | null
  ends_at?: string | Date | null
  discount_type: "percentage" | "fixed"
  discount_value: number | string
  items?: ({ position: number } | null)[] | null
}

/** Bundle con articoli ordinati, sconto numerico e stato (attivo, programmato, scaduto, spento). */
export const presentBundle = <T extends GraphBundle>(b: T) => ({
  ...b,
  discount_value: Number(b.discount_value),
  items: [...(b.items ?? [])].filter(Boolean).sort((x, y) => x!.position - y!.position),
  status: bundleStatus(b),
})

export const retrieveAdminBundle = async (container: MedusaContainer, id: string) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "bundle", fields: ADMIN_BUNDLE_FIELDS, filters: { id } })
  const bundle = (data as unknown as GraphBundle[])[0]
  return bundle ? presentBundle(bundle) : null
}
