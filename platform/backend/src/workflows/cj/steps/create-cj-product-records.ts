import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"

export type CreateCjProductRecordsInput = {
  cj_pid: string
  cj_sku: string | null
  name: string
  from_country_code: string
  variants: {
    cj_vid: string
    cj_sku: string | null
    cost_usd: number
    weight_g: number | null
    stock: number
    shipping_usd?: number | null
    shipping_logistic?: string | null
  }[]
}

/** Salva prodotto e varianti CJ nel modulo. Compensazione: li elimina. */
export const createCjProductRecordsStep = createStep(
  "create-cj-product-records",
  async (input: CreateCjProductRecordsInput, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const now = new Date()

    const product = await cj.createCjProducts({
      cj_pid: input.cj_pid,
      cj_sku: input.cj_sku,
      name: input.name,
      from_country_code: input.from_country_code,
      last_synced_at: now,
    })
    const variants = await cj.createCjVariants(
      input.variants.map((v) => ({
        cj_vid: v.cj_vid,
        cj_sku: v.cj_sku,
        cost_usd: v.cost_usd,
        weight_g: v.weight_g === null ? null : Math.round(v.weight_g),
        last_known_stock: v.stock,
        last_synced_at: now,
        shipping_usd: v.shipping_usd ?? null,
        shipping_logistic: v.shipping_logistic ?? null,
        shipping_checked_at: v.shipping_usd != null ? now : null,
        product_id: product.id,
      }))
    )

    return new StepResponse(
      { product_id: product.id, variants: variants.map((v) => ({ id: v.id, cj_vid: v.cj_vid })) },
      { productId: product.id, variantIds: variants.map((v) => v.id) }
    )
  },
  async (created, { container }) => {
    if (!created) return
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    await cj.deleteCjVariants(created.variantIds)
    await cj.deleteCjProducts(created.productId)
  }
)
