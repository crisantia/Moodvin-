import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"

type Update = { id: string; last_known_stock: number }
type Previous = { id: string; last_known_stock: number; last_synced_at: Date | null }

/** Registra giacenza e data di sincronizzazione. Compensazione: ripristina i valori precedenti. */
export const updateCjVariantsSyncStep = createStep(
  "update-cj-variants-sync",
  async (input: { updates: Update[]; previous: Previous[] }, { container }) => {
    if (!input.updates.length) return new StepResponse(0, [] as Previous[])
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const now = new Date()
    await cj.updateCjVariants(input.updates.map((u) => ({ id: u.id, last_known_stock: u.last_known_stock, last_synced_at: now })))
    const ids = new Set(input.updates.map((u) => u.id))
    return new StepResponse(input.updates.length, input.previous.filter((p) => ids.has(p.id)))
  },
  async (previous, { container }) => {
    if (!previous?.length) return
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    await cj.updateCjVariants(previous)
  }
)
