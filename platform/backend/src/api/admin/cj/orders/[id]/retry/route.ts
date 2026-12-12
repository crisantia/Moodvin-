import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework"
import { MedusaError } from "@medusajs/framework/utils"
import { CJ_DROPSHIPPING_MODULE, CJ_NOT_CONFIGURED_ERROR, type CjDropshippingModuleService } from "../../../../../../modules/cj-dropshipping"
import { placeCjOrderSafely } from "../../../../../../workflows/cj/cj-order-runners"

/**
 * POST /admin/cj/orders/:id/retry: reinvia a CJ un ordine fallito.
 * Idempotente: se l'ordine risulta già inviato non viene creato di nuovo.
 */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const cj = req.scope.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  if (!(await cj.isConfigured())) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, CJ_NOT_CONFIGURED_ERROR)
  }
  const record = await cj.retrieveCjOrder(req.params.id).catch(() => null)
  if (!record) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Ordine CJ ${req.params.id} non trovato`)
  }
  if (record.status !== "failed") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Si possono riprovare solo gli ordini falliti (stato: ${record.status})`)
  }

  const result = await placeCjOrderSafely(req.scope, record.order_number)
  const cj_order = await cj.retrieveCjOrder(record.id).catch(() => null)
  res.json({ result, cj_order })
}
