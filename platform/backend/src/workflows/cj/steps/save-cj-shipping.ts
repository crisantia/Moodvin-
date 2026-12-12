import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import type { ShippingEstimate } from "../../../utils/cj/shipping-estimate"

type Previous = { id: string; shipping_usd: number | null; shipping_logistic: string | null; shipping_checked_at: Date | null }

/** Salva le stime di spedizione sulle varianti CJ. Compensazione: ripristina i valori precedenti. */
export const saveCjShippingStep = createStep(
  "save-cj-shipping",
  async (
    input: { variants: { id: string; vid: string }[]; estimates: Record<string, ShippingEstimate> },
    { container }
  ) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const targets = input.variants.filter((v) => input.estimates[v.vid])
    if (!targets.length) return new StepResponse({ updated: 0 }, [] as Previous[])

    const before = await cj.listCjVariants({ id: targets.map((t) => t.id) })
    const now = new Date()
    await cj.updateCjVariants(
      targets.map((t) => ({
        id: t.id,
        shipping_usd: input.estimates[t.vid].usd,
        shipping_logistic: input.estimates[t.vid].logistic,
        shipping_checked_at: now,
      }))
    )
    return new StepResponse(
      { updated: targets.length },
      before.map((v) => ({
        id: v.id,
        shipping_usd: v.shipping_usd == null ? null : Number(v.shipping_usd),
        shipping_logistic: v.shipping_logistic ?? null,
        shipping_checked_at: (v.shipping_checked_at as Date | null) ?? null,
      }))
    )
  },
  async (previous, { container }) => {
    if (!previous?.length) return
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    await cj.updateCjVariants(previous)
  }
)
