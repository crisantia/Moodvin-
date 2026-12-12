import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"

type Input = { order_id: string; cj_order_id: string }

/**
 * Collega ordine Medusa e ordine CJ (module link), solo se non già collegati:
 * i ritentativi non creano doppioni. Compensazione: rimuove il link se l'ha creato.
 */
export const linkCjOrderToOrderStep = createStep(
  "link-cj-order-to-order",
  async (input: Input, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "cj_order",
      fields: ["id", "order.id"],
      filters: { id: input.cj_order_id },
    })
    const linkedOrderId = (data[0] as { order?: { id?: string } | null } | undefined)?.order?.id
    if (linkedOrderId === input.order_id) return new StepResponse(false, undefined as Input | undefined)

    const link = container.resolve(ContainerRegistrationKeys.LINK)
    await link.create({
      [Modules.ORDER]: { order_id: input.order_id },
      [CJ_DROPSHIPPING_MODULE]: { cj_order_id: input.cj_order_id },
    })
    return new StepResponse(true, input as Input | undefined)
  },
  async (created: Input | undefined, { container }) => {
    if (!created) return
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    await link.dismiss({
      [Modules.ORDER]: { order_id: created.order_id },
      [CJ_DROPSHIPPING_MODULE]: { cj_order_id: created.cj_order_id },
    })
  }
)
