import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework"
import { MedusaError } from "@medusajs/framework/utils"
import { CJ_DROPSHIPPING_MODULE, CJ_NOT_CONFIGURED_ERROR, type CjDropshippingModuleService } from "../../../../../modules/cj-dropshipping"
import { runCjOrderSync } from "../../../../../workflows/cj/cj-order-runners"
import type { AdminSyncCjOrdersType } from "../validators"

/** POST /admin/cj/orders/sync: un giro di sincronizzazione subito (come il job). */
export const POST = async (req: AuthenticatedMedusaRequest<AdminSyncCjOrdersType>, res: MedusaResponse) => {
  const cj = req.scope.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  if (!(await cj.isConfigured())) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, CJ_NOT_CONFIGURED_ERROR)
  }
  const summary = await runCjOrderSync(req.scope, { limit: req.validatedBody?.limit ?? 100 })
  res.json({ summary })
}
