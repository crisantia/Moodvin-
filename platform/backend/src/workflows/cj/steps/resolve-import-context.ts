import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import type { CategoryCandidate } from "../../../utils/cj/category-match"
import type { CategoryNode, CategoryPricingRule, PricingSettings } from "../../../utils/cj/pricing"
import { loadPricingContext } from "../helpers/pricing-data"

export type CjImportContext = {
  /** Prodotto già importato con questo pid (idempotenza). */
  existing_product_id: string | null
  shipping_profile_id: string
  sales_channel_ids: string[]
  stock_location_id: string
  from_country_code: string
  /** Categorie attive e pubbliche del negozio (per la scelta automatica). */
  categories: CategoryCandidate[]
  /** Regole di prezzo (Admin → Prezzi e margini, altrimenti .env). */
  pricing: PricingSettings
  /** Regole per categoria e albero delle categorie (per la gerarchia dei prezzi). */
  category_rules: CategoryPricingRule[]
  category_nodes: CategoryNode[]
}

export type CjImportContextInput = {
  pid: string
  category_ids?: string[]
  collection_id?: string | null
}

const CHANNEL_NAMES = ["Zampilo B2C", "Zampilo B2B"]

/**
 * Tutto ciò che serve per importare: profilo di spedizione usato dalle opzioni
 * di spedizione (altrimenti il checkout non mostra corrieri), canali B2C/B2B,
 * magazzino e, se esiste già, il prodotto importato con lo stesso pid.
 */
export const resolveImportContextStep = createStep(
  "resolve-cj-import-context",
  async (input: CjImportContextInput, { container }) => {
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

    const { data: categoryRows } = await query.graph({
      entity: "product_category",
      fields: ["id", "name", "handle", "is_active", "is_internal", "parent_category.name", "category_children.id"],
    })
    const categories: CategoryCandidate[] = categoryRows
      .filter((c) => c.is_active && !c.is_internal)
      .map((c) => ({
        id: c.id,
        name: c.name,
        handle: c.handle,
        is_leaf: !(c.category_children ?? []).length,
        parent_name: (c.parent_category as { name?: string } | null)?.name ?? null,
      }))

    // Scelte esplicite dall'Admin: devono esistere, altrimenti ci si ferma prima di scrivere.
    const unknownCategories = (input.category_ids ?? []).filter((id) => !categoryRows.some((c) => c.id === id))
    if (unknownCategories.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Categoria non trovata: ${unknownCategories.join(", ")}`)
    }
    if (input.collection_id) {
      const { data: collections } = await query.graph({
        entity: "product_collection",
        fields: ["id"],
        filters: { id: input.collection_id },
      })
      if (!collections.length) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `Collezione non trovata: ${input.collection_id}`)
      }
    }

    const context: CjImportContext = {
      existing_product_id: existingProductId,
      shipping_profile_id: shippingProfileId,
      sales_channel_ids: salesChannelIds,
      stock_location_id: stockLocationId,
      from_country_code: cj.getOptions().defaultFromCountry ?? "CN",
      categories,
      ...(await loadPricingContext(container).then((p) => ({
        pricing: p.global,
        category_rules: p.rules,
        category_nodes: p.categories,
      }))),
    }
    return new StepResponse(context)
  }
)
