import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"

export type CjVariantToSync = {
  cj_variant_id: string
  cj_vid: string
  /** pid CJ del prodotto: le giacenze si leggono per prodotto (una chiamata per tutte le varianti). */
  cj_pid: string | null
  from_country_code: string
  previous_stock: number
  previous_synced_at: Date | null
  /** Livello di magazzino Medusa da aggiornare (null se la variante non ne ha uno). */
  inventory_item_id: string | null
  has_level: boolean
}

/**
 * Prossimo blocco di varianti da sincronizzare: prima quelle mai sincronizzate,
 * poi le più vecchie (rotazione equa con quota giornaliera limitata).
 */
export const loadCjVariantsForSyncStep = createStep(
  "load-cj-variants-for-sync",
  async (input: { limit: number; offset: number }, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    const never = await cj.listCjVariants({ last_synced_at: null }, { take: input.limit, skip: input.offset, order: { created_at: "ASC" } })
    const neverCount = input.offset === 0 ? never.length : 0
    const rest =
      never.length < input.limit
        ? await cj.listCjVariants(
            { last_synced_at: { $ne: null } },
            { take: input.limit - never.length, skip: Math.max(0, input.offset - neverCount), order: { last_synced_at: "ASC" } }
          )
        : []
    const batch = [...never, ...rest]
    if (!batch.length) return new StepResponse({ variants: [] as CjVariantToSync[], location_id: null as string | null })

    const { data: rows } = await query.graph({
      entity: "cj_variant",
      fields: ["id", "product.cj_pid", "product.from_country_code", "product_variant.inventory_items.inventory_item_id"],
      filters: { id: batch.map((v) => v.id) },
    })
    const { data: locations } = await query.graph({ entity: "stock_location", fields: ["id"], pagination: { take: 1 } })
    const locationId = locations[0]?.id ?? null

    const itemByVariant = new Map(
      rows.map((r) => {
        const pv = (r as { product_variant?: { inventory_items?: ({ inventory_item_id?: string } | null)[] } | null }).product_variant
        return [r.id, pv?.inventory_items?.find((i) => i?.inventory_item_id)?.inventory_item_id ?? null]
      })
    )
    const pidByVariant = new Map(rows.map((r) => [r.id, (r as { product?: { cj_pid?: string } }).product?.cj_pid ?? null]))
    const countryByVariant = new Map(rows.map((r) => [r.id, (r as { product?: { from_country_code?: string } }).product?.from_country_code ?? "CN"]))

    const itemIds = [...itemByVariant.values()].filter(Boolean) as string[]
    const { data: levels } =
      locationId && itemIds.length
        ? await query.graph({
            entity: "inventory_level",
            fields: ["inventory_item_id", "location_id"],
            filters: { inventory_item_id: itemIds, location_id: locationId },
          })
        : { data: [] as { inventory_item_id: string }[] }
    const withLevel = new Set(levels.map((l) => l.inventory_item_id))

    const variants: CjVariantToSync[] = batch.map((v) => {
      const itemId = itemByVariant.get(v.id) ?? null
      return {
        cj_variant_id: v.id,
        cj_vid: v.cj_vid,
        cj_pid: pidByVariant.get(v.id) ?? null,
        from_country_code: countryByVariant.get(v.id) ?? "CN",
        previous_stock: v.last_known_stock,
        previous_synced_at: v.last_synced_at ? new Date(v.last_synced_at) : null,
        inventory_item_id: itemId,
        has_level: !!itemId && withLevel.has(itemId),
      }
    })
    return new StepResponse({ variants, location_id: locationId })
  }
)
