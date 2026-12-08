import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"

/**
 * Segna le varianti CJ con prezzo manuale (o dalla regola). Riceve id di varianti
 * Medusa. Compensazione: ripristina i valori precedenti.
 */
export const setCjManualPriceStep = createStep(
  "set-cj-manual-price",
  async (input: { flags: { variant_id: string; manual: boolean }[] }, { container }) => {
    if (!input.flags.length) return new StepResponse({ updated: 0 }, [] as { id: string; manual_price: boolean }[])
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const { data } = await query.graph({
      entity: "product_variant",
      fields: ["id", "cj_variant.id", "cj_variant.manual_price"],
      filters: { id: input.flags.map((f) => f.variant_id) },
    })
    const wanted = new Map(input.flags.map((f) => [f.variant_id, f.manual]))
    const changes = data
      .map((v) => (v as { id: string; cj_variant?: { id: string; manual_price: boolean } | null }))
      .filter((v) => v.cj_variant && v.cj_variant.manual_price !== wanted.get(v.id))
      .map((v) => ({ id: v.cj_variant!.id, before: v.cj_variant!.manual_price, after: wanted.get(v.id)! }))
    if (changes.length) await cj.updateCjVariants(changes.map((c) => ({ id: c.id, manual_price: c.after })))
    return new StepResponse({ updated: changes.length }, changes.map((c) => ({ id: c.id, manual_price: c.before })))
  },
  async (previous, { container }) => {
    if (!previous?.length) return
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    await cj.updateCjVariants(previous)
  }
)
