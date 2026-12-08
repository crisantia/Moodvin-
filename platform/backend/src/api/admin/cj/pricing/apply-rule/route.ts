import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { applyCjPriceRuleWorkflow } from "../../../../../workflows/cj/workflows/apply-cj-price-rule"
import type { AdminCjApplyRuleType } from "../validators"

/**
 * POST /admin/cj/pricing/apply-rule { variant_ids, override_manual? } — prezzi dalla
 * gerarchia manuale > categoria > globale (idempotente). I prezzi manuali restano
 * salvo override_manual.
 */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjApplyRuleType>, res: MedusaResponse) => {
  const { result } = await applyCjPriceRuleWorkflow(req.scope).run({ input: req.validatedBody })
  res.json(result)
}
