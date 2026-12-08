import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { syncCjB2bPricesWorkflow } from "../../../../../../workflows/cj/workflows/sync-cj-b2b-prices"
import type { AdminCjSyncB2bType } from "../../validators"

/** POST /admin/cj/pricing/b2b/sync { variant_ids? } — riallinea il listino B2B (tutte le varianti CJ se vuoto). */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjSyncB2bType>, res: MedusaResponse) => {
  const { result } = await syncCjB2bPricesWorkflow(req.scope).run({
    input: req.validatedBody.variant_ids?.length ? { variant_ids: req.validatedBody.variant_ids } : {},
  })
  res.json(result)
}
