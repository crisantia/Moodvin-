import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { syncCjInventoryWorkflow } from "../../../../../workflows/cj/workflows/sync-cj-inventory"
import { cjServiceOr400 } from "../helpers"
import type { AdminCjSyncInventoryType } from "../validators"

/** POST /admin/cj/products/sync-inventory { limit? } — sincronizza subito un blocco di varianti. */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjSyncInventoryType>, res: MedusaResponse) => {
  if (!(await cjServiceOr400(req, res))) return
  const { result } = await syncCjInventoryWorkflow(req.scope).run({
    input: { limit: req.validatedBody.limit, offset: 0 },
  })
  res.json(result)
}
