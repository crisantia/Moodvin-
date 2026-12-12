import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"
import { CJ_ERROR, CjApiError } from "../../../modules/cj-dropshipping/lib/errors"
import type { CjCreateOrderInput, CjCreateOrderResult } from "../../../modules/cj-dropshipping/lib/types"

export type CreatedCjOrder = CjCreateOrderResult & { alreadyExisted: boolean }

/**
 * Crea l'ordine su CJ. Idempotente: se CJ risponde "ordine già esistente"
 * (stesso orderNumber, es. dopo un timeout) non è un errore e non si compensa.
 * Compensazione: elimina l'ordine creato (CJ lo consente solo se non è pagato).
 */
export const createCjRemoteOrderStep = createStep(
  "create-cj-remote-order",
  async (input: CjCreateOrderInput, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    try {
      const result = await (await cj.getClient()).createOrder(input)
      const created: CreatedCjOrder = { ...result, alreadyExisted: false }
      return new StepResponse(created, result.orderId ?? "")
    } catch (error) {
      if (error instanceof CjApiError && error.code === CJ_ERROR.ORDER_EXISTS) {
        // Già creato in un tentativo precedente: lo stato reale arriva dalla sincronizzazione.
        const existing: CreatedCjOrder = { orderId: "", orderNumber: input.orderNumber, alreadyExisted: true }
        // Compensazione vuota: l'ordine non l'ha creato questo tentativo.
        return new StepResponse(existing, "")
      }
      throw error
    }
  },
  async (cjOrderId: string | undefined, { container }) => {
    // "" = niente da annullare
    if (!cjOrderId) return
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    // Best effort: se l'ordine è già pagato CJ rifiuta, e resta da gestire a mano.
    await cj
      .getClient()
      .then((client) => client.deleteOrder(cjOrderId))
      .catch(() => undefined)
  }
)
