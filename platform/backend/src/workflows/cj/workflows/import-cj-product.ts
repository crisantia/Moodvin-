import { Modules } from "@medusajs/framework/utils"
import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createProductsWorkflow, createRemoteLinkStep } from "@medusajs/medusa/core-flows"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import { matchVariantLinks, resolvePricingRule } from "../../../utils/cj/import-helpers"
import type { PricingRule } from "../../../utils/cj/pricing"
import { mapCjProduct } from "../../../utils/cj/product-mapper"
import { createCjInventoryLevelsStep } from "../steps/create-cj-inventory-levels"
import { createCjProductRecordsStep } from "../steps/create-cj-product-records"
import { fetchCjProductStep } from "../steps/fetch-cj-product"
import { getVariantInventoryItemsStep } from "../steps/get-variant-inventory-items"
import { resolveImportContextStep } from "../steps/resolve-import-context"

export type ImportCjProductInput = {
  pid: string
  status?: "draft" | "published"
  pricing?: Partial<PricingRule>
}

export type ImportCjProductOutput = { product_id: string; created: boolean }

/**
 * Importa un prodotto CJ come prodotto Medusa (pattern Saga: ogni step che
 * scrive ha la sua compensazione, quindi o va tutto a buon fine o non resta nulla).
 *
 * 1. contesto (profilo di spedizione, canali B2C/B2B, magazzino) e controllo pid già importato
 * 2. se nuovo: lettura da CJ → mappatura (prezzi con la regola CJ_PRICE_*) → prodotto Medusa
 *    → record CJ → link varianti ↔ vid → giacenze iniziali nel magazzino
 * Idempotente: rilanciato sullo stesso pid restituisce il prodotto esistente.
 */
export const importCjProductWorkflow = createWorkflow("import-cj-product", function (input: ImportCjProductInput) {
  const context = resolveImportContextStep(transform(input, (i) => ({ pid: i.pid })))

  const createdProductId = when("import-cj-product-is-new", context, (ctx) => !ctx.existing_product_id).then(() => {
    const cjProduct = fetchCjProductStep(transform(input, (i) => ({ pid: i.pid })))

    const mapped = transform({ cjProduct, context, input }, (data) =>
      mapCjProduct(data.cjProduct, {
        pricing: resolvePricingRule(process.env, data.input.pricing),
        shippingProfileId: data.context.shipping_profile_id,
        salesChannelIds: data.context.sales_channel_ids,
        status: data.input.status ?? "draft",
        fromCountryCode: data.context.from_country_code,
      })
    )

    const products = createProductsWorkflow.runAsStep({
      input: transform(mapped, (m) => ({ products: [m.product] })),
    })

    const records = createCjProductRecordsStep(
      transform({ cjProduct, mapped, context }, (data) => ({
        cj_pid: data.cjProduct.pid,
        cj_sku: data.cjProduct.productSku ?? null,
        name: data.mapped.product.title,
        from_country_code: data.context.from_country_code,
        variants: data.mapped.variants,
      }))
    )

    const links = transform({ products, records, mapped }, (data) =>
      matchVariantLinks(
        data.products[0]?.variants ?? [],
        data.records.variants,
        Object.fromEntries(data.mapped.variants.map((v) => [v.cj_vid, v.sku]))
      ).map((pair) => ({
        [Modules.PRODUCT]: { product_variant_id: pair.product_variant_id },
        [CJ_DROPSHIPPING_MODULE]: { cj_variant_id: pair.cj_variant_id },
      }))
    )
    createRemoteLinkStep(links)

    const items = getVariantInventoryItemsStep(
      transform(products, (p) => ({ variant_ids: (p[0]?.variants ?? []).map((v) => v.id) }))
    )

    const levels = transform({ items, products, mapped, context }, (data) => {
      const stockBySku = new Map(data.mapped.variants.map((v) => [v.sku, v.stock]))
      const skuByVariant = new Map((data.products[0]?.variants ?? []).map((v) => [v.id, v.sku ?? ""]))
      return data.items.map((item) => ({
        inventory_item_id: item.inventory_item_id,
        location_id: data.context.stock_location_id,
        stocked_quantity: stockBySku.get(skuByVariant.get(item.variant_id) ?? "") ?? 0,
      }))
    })

    // Niente "when" annidato (non supportato dal workflow SDK): lo step ignora le liste vuote.
    createCjInventoryLevelsStep(transform(levels, (l) => ({ levels: l })))

    return transform(products, (p) => p[0].id)
  })

  const result = transform({ context, createdProductId }, (data): ImportCjProductOutput => ({
    product_id: (data.createdProductId ?? data.context.existing_product_id) as string,
    created: !!data.createdProductId,
  }))

  return new WorkflowResponse(result)
})
