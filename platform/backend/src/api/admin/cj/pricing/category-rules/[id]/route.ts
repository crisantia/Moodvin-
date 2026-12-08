import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  deleteCjCategoryRuleWorkflow,
  updateCjCategoryRuleWorkflow,
} from "../../../../../../workflows/cj/workflows/cj-category-pricing-rules"
import type { AdminCjUpdateCategoryRuleType } from "../../validators"

/** POST /admin/cj/pricing/category-rules/:id — modifica la regola. */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjUpdateCategoryRuleType>, res: MedusaResponse) => {
  const { result } = await updateCjCategoryRuleWorkflow(req.scope).run({ input: { id: req.params.id, ...req.validatedBody } })
  res.json({ category_rule: result })
}

/** DELETE /admin/cj/pricing/category-rules/:id — elimina la regola (i prezzi restano finché non si riapplica). */
export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await deleteCjCategoryRuleWorkflow(req.scope).run({ input: { id: req.params.id } })
  res.json({ id: req.params.id, object: "cj_category_pricing_rule", deleted: true })
}
