import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"

type CjOrderUpdate = { id: string } & Record<string, unknown>

/**
 * Aggiorna un record cj_order. Compensazione: ripristina i valori precedenti
 * dei soli campi modificati.
 */
export const updateCjOrderRecordStep = createStep(
  "update-cj-order-record",
  async (update: CjOrderUpdate, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const current = (await cj.retrieveCjOrder(update.id)) as unknown as Record<string, unknown>
    const previous = Object.fromEntries(Object.keys(update).map((key) => [key, current[key] ?? null]))
    const record = await cj.updateCjOrders(update as never)
    return new StepResponse(record, previous as CjOrderUpdate)
  },
  async (previous: CjOrderUpdate | undefined, { container }) => {
    if (!previous?.id) return
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    await cj.updateCjOrders(previous as never)
  }
)
