import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createCjCategoryRuleWorkflow } from "../../../../../workflows/cj/workflows/cj-category-pricing-rules"
import type { AdminCjCreateCategoryRuleType } from "../validators"

/** GET /admin/cj/pricing/category-rules — regole per categoria, con nome e padre della categoria. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cj_category_pricing_rule",
    fields: ["id", "category_id", "settings", "active", "created_at", "updated_at", "category.id", "category.name", "category.parent_category_id"],
    pagination: { take: 1000, skip: 0 },
  })
  res.json({ category_rules: data })
}

/** POST /admin/cj/pricing/category-rules — nuova regola (una per categoria). */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjCreateCategoryRuleType>, res: MedusaResponse) => {
  const { result } = await createCjCategoryRuleWorkflow(req.scope).run({ input: req.validatedBody })
  res.status(201).json({ category_rule: result })
}
