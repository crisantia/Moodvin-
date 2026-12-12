import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"
import type { OrderLike } from "../../../utils/cj/order-mapper"
import type { CjOrderLike } from "../../../utils/cj/order-sync"

export type CjOrderContext = {
  order: OrderLike
  /** variant_id Medusa → vid CJ, solo per le varianti importate da CJ. */
  vidByVariantId: Record<string, string>
  /** Paese del magazzino CJ di partenza (dai prodotti CJ dell'ordine). */
  fromCountryCode: string
  existing: (CjOrderLike & { order_number: string }) | null
}

/**
 * Legge l'ordine, le varianti CJ collegate (module link) e l'eventuale ordine
 * CJ già esistente. Solo lettura: nessuna compensazione.
 */
export const loadCjOrderContextStep = createStep(
  "load-cj-order-context",
  async ({ order_id }: { order_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)

    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "email",
        "items.id",
        "items.variant_id",
        "items.quantity",
        "shipping_address.first_name",
        "shipping_address.last_name",
        "shipping_address.company",
        "shipping_address.address_1",
        "shipping_address.address_2",
        "shipping_address.city",
        "shipping_address.province",
        "shipping_address.postal_code",
        "shipping_address.country_code",
        "shipping_address.phone",
      ],
      filters: { id: order_id },
    })
    const order = orders[0]
    if (!order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `Ordine ${order_id} non trovato`)
    }

    const variantIds = [...new Set((order.items ?? []).map((i) => i?.variant_id).filter((id): id is string => !!id))]
    const vidByVariantId: Record<string, string> = {}
    const fromCountries: string[] = []
    if (variantIds.length) {
      const { data: variants } = await query.graph({
        entity: "product_variant",
        fields: ["id", "cj_variant.cj_vid", "cj_variant.product.from_country_code"],
        filters: { id: variantIds },
      })
      for (const variant of variants as {
        id: string
        cj_variant?: { cj_vid?: string; product?: { from_country_code?: string } } | null
      }[]) {
        if (variant.cj_variant?.cj_vid) {
          vidByVariantId[variant.id] = variant.cj_variant.cj_vid
          if (variant.cj_variant.product?.from_country_code) fromCountries.push(variant.cj_variant.product.from_country_code)
        }
      }
    }

    const [existing] = await cj.listCjOrders({ order_number: order.id }, { take: 1 })

    return new StepResponse<CjOrderContext>({
      order: order as unknown as OrderLike,
      vidByVariantId,
      // Un ordine CJ parte da un solo magazzino: si usa il primo paese trovato.
      fromCountryCode: (fromCountries[0] || cj.getOptions().defaultFromCountry || "CN").toUpperCase(),
      existing: (existing as unknown as CjOrderContext["existing"]) ?? null,
    })
  }
)
