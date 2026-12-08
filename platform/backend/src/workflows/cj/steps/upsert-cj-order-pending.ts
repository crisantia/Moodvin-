import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"

type Input = {
  order_number: string
  logistic_name: string
  sandbox: boolean
  existing: { id: string; status: string; attempts?: number | null; last_error?: string | null; logistic_name?: string | null } | null
}

type Compensation = { id: string; created: boolean; previous?: Record<string, unknown> }

/**
 * Prenota l'invio: crea (o rimette in "pending" un record fallito) il record
 * cj_order e conta il tentativo. L'order_number univoco impedisce due invii
 * concorrenti dello stesso ordine.
 * Compensazione: elimina il record nuovo o ripristina quello precedente.
 */
export const upsertCjOrderPendingStep = createStep(
  "upsert-cj-order-pending",
  async (input: Input, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)

    if (input.existing) {
      const previous = {
        status: input.existing.status,
        attempts: input.existing.attempts ?? 0,
        last_error: input.existing.last_error ?? null,
        logistic_name: input.existing.logistic_name ?? null,
      }
      const record = await cj.updateCjOrders({
        id: input.existing.id,
        status: "pending",
        attempts: previous.attempts + 1,
        last_error: null,
        logistic_name: input.logistic_name,
        sandbox: input.sandbox,
      })
      return new StepResponse(record, { id: record.id, created: false, previous } as Compensation)
    }

    const record = await cj.createCjOrders({
      order_number: input.order_number,
      status: "pending",
      attempts: 1,
      logistic_name: input.logistic_name,
      sandbox: input.sandbox,
    })
    return new StepResponse(record, { id: record.id, created: true } as Compensation)
  },
  async (compensation: Compensation | undefined, { container }) => {
    if (!compensation) return
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    if (compensation.created) {
      await cj.deleteCjOrders(compensation.id)
    } else if (compensation.previous) {
      await cj.updateCjOrders({ id: compensation.id, ...compensation.previous })
    }
  }
)
