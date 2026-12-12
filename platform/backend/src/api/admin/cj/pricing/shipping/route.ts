import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { refreshCjShippingWorkflow } from "../../../../../workflows/cj/workflows/refresh-cj-shipping"
import { cjServiceOr400, sendCjError } from "../../products/helpers"
import type { AdminCjRefreshShippingType } from "../validators"

/**
 * POST /admin/cj/pricing/shipping { variant_ids?, limit?, force? } — ricalcola la
 * spedizione CJ stimata verso l'Italia. `variant_ids` sono id di varianti Medusa.
 */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjRefreshShippingType>, res: MedusaResponse) => {
  if (!(await cjServiceOr400(req, res))) return
  const body = req.validatedBody
  let cjVariantIds: string[] | undefined
  if (body.variant_ids?.length) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product_variant",
      fields: ["id", "cj_variant.id"],
      filters: { id: body.variant_ids },
    })
    cjVariantIds = data.map((v) => (v as { cj_variant?: { id: string } | null }).cj_variant?.id).filter((id): id is string => !!id)
    if (!cjVariantIds.length) {
      res.status(404).json({ type: "not_found", message: "Nessuna variante CJ tra quelle selezionate." })
      return
    }
  }
  try {
    const { result } = await refreshCjShippingWorkflow(req.scope).run({
      input: { variant_ids: cjVariantIds, limit: body.limit, force: body.force },
    })
    res.json(result)
  } catch (error) {
    if (!sendCjError(res, error)) throw error
  }
}
