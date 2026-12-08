import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadBundleFloorCheck } from "../../../../workflows/bundle/helpers/floor-check"
import type { AdminBundleFloorCheckType } from "../validators"

/**
 * POST /admin/bundles/check — avviso pavimento mentre si scrive il bundle:
 * per ogni articolo prezzo, pavimento CJ, prezzo scontato e sconto che il carrello concederà.
 */
export const POST = async (req: AuthenticatedMedusaRequest<AdminBundleFloorCheckType>, res: MedusaResponse) => {
  const { items, discount_type, discount_value } = req.validatedBody
  const { rows, check } = await loadBundleFloorCheck(req.scope, items, { type: discount_type, value: discount_value })
  res.json({ rows, ...check })
}
