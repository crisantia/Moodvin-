import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/** Inventory item di ogni variante (creati da Medusa per le varianti con manage_inventory). */
export const getVariantInventoryItemsStep = createStep(
  "get-cj-variant-inventory-items",
  async (input: { variant_ids: string[] }, { container }) => {
    if (!input.variant_ids.length) return new StepResponse([] as { variant_id: string; inventory_item_id: string }[])
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product_variant",
      fields: ["id", "inventory_items.inventory_item_id"],
      filters: { id: input.variant_ids },
    })
    const items = data.flatMap((variant) =>
      (variant.inventory_items ?? []).flatMap((i) =>
        i?.inventory_item_id ? [{ variant_id: variant.id, inventory_item_id: i.inventory_item_id as string }] : []
      )
    )
    return new StepResponse(items)
  }
)
