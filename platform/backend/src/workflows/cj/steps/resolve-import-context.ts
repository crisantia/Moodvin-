import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"

export type CjImportContext = {
  /** Prodotto già importato con questo pid (idempotenza). */
  existing_product_id: string | null
  shipping_profile_id: string
  sales_channel_ids: string[]
  stock_location_id: string
  from_country_code: string
}

const CHANNEL_NAMES = ["Zampilo B2C", "Zampilo B2B"]

/**
 * Tutto ciò che serve per importare: profilo di spedizione usato dalle opzioni
 * di spedizione (altrimenti il checkout non mostra corrieri), canali B2C/B2B,
 * magazzino e, se esiste già, il prodotto importato con lo stesso pid.
 */
export const resolveImportContextStep = createStep(
  "resolve-cj-import-context",
  async (input: { pid: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)

    const { data: existing } = await query.graph({
      entity: "cj_product",
      fields: ["id", "variants.product_variant.product_id"],
      filters: { cj_pid: input.pid },
    })
    const existingProductId =
      (existing[0]?.variants ?? [])
        .map((v) => (v as { product_variant?: { product_id?: string } | null })?.product_variant?.product_id)
        .find(Boolean) ?? null

    const { data: shippingOptions } = await query.graph({
      entity: "shipping_option",
      fields: ["id", "shipping_profile_id"],
    })
    const profileIds = [...new Set(shippingOptions.map((o) => o.shipping_profile_id).filter(Boolean))] as string[]
    let shippingProfileId = profileIds[0]
    if (!shippingProfileId) {
      const { data: profiles } = await query.graph({ entity: "shipping_profile", fields: ["id", "type"] })
      shippingProfileId = (profiles.find((p) => p.type === "default") ?? profiles[0])?.id as string
    }
    if (!shippingProfileId) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Nessun profilo di spedizione: configura le spedizioni prima di importare")
    }

    const { data: channels } = await query.graph({ entity: "sales_channel", fields: ["id", "name"] })
    let salesChannelIds = channels.filter((c) => CHANNEL_NAMES.includes(c.name)).map((c) => c.id)
    if (!salesChannelIds.length) {
      const { data: stores } = await query.graph({ entity: "store", fields: ["default_sales_channel_id"] })
      salesChannelIds = [stores[0]?.default_sales_channel_id].filter(Boolean) as string[]
    }

    const { data: locations } = await query.graph({ entity: "stock_location", fields: ["id"], pagination: { take: 1 } })
    const stockLocationId = locations[0]?.id
    if (!stockLocationId) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Nessun magazzino (stock location) configurato")
    }

    const context: CjImportContext = {
      existing_product_id: existingProductId,
      shipping_profile_id: shippingProfileId,
      sales_channel_ids: salesChannelIds,
      stock_location_id: stockLocationId,
      from_country_code: cj.getOptions().defaultFromCountry ?? "CN",
    }
    return new StepResponse(context)
  }
)
