import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type CjShipmentContext = {
  order_id: string
  /** Righe CJ ancora da evadere, con la quantità residua. */
  items: { id: string; quantity: number }[]
  location_id: string | null
  /** Spedizione già creata a mano dall'operatore, se le righe CJ risultano tutte evase. */
  existing_fulfillment_id: string | null
}

/**
 * Prepara la spedizione Medusa per le righe CJ di un ordine: quantità non
 * ancora evase e magazzino. Solo lettura.
 */
export const loadCjShipmentContextStep = createStep(
  "load-cj-shipment-context",
  async ({ order_id }: { order_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "items.id",
        "items.variant_id",
        "items.quantity",
        "items.detail.fulfilled_quantity",
        "fulfillments.id",
        "fulfillments.created_at",
      ],
      filters: { id: order_id },
    })
    const order = orders[0] as
      | {
          id: string
          items?: { id: string; variant_id?: string | null; quantity: number; detail?: { fulfilled_quantity?: number } | null }[]
          fulfillments?: { id: string; created_at?: string | Date }[]
        }
      | undefined
    if (!order) {
      return new StepResponse<CjShipmentContext>({ order_id, items: [], location_id: null, existing_fulfillment_id: null })
    }

    const variantIds = [...new Set((order.items ?? []).map((i) => i.variant_id).filter((id): id is string => !!id))]
    const cjVariantIds = new Set<string>()
    if (variantIds.length) {
      const { data: variants } = await query.graph({
        entity: "product_variant",
        fields: ["id", "cj_variant.id"],
        filters: { id: variantIds },
      })
      for (const v of variants as { id: string; cj_variant?: { id?: string } | null }[]) {
        if (v.cj_variant?.id) cjVariantIds.add(v.id)
      }
    }

    const items = (order.items ?? [])
      .filter((i) => i.variant_id && cjVariantIds.has(i.variant_id))
      .map((i) => ({ id: i.id, quantity: Number(i.quantity) - Number(i.detail?.fulfilled_quantity ?? 0) }))
      .filter((i) => i.quantity > 0)

    const { data: locations } = await query.graph({ entity: "stock_location", fields: ["id"], pagination: { take: 1 } })
    const latest = [...(order.fulfillments ?? [])].sort(
      (a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
    )[0]

    return new StepResponse<CjShipmentContext>({
      order_id,
      items,
      location_id: (locations[0] as { id?: string } | undefined)?.id ?? null,
      existing_fulfillment_id: latest?.id ?? null,
    })
  }
)
