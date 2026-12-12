import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import type { CategoryRuleOverride } from "../../../utils/cj/pricing"

export type CjCategoryRuleData = { category_id: string; settings: CategoryRuleOverride; active: boolean }
type Saved = { id: string; category_id: string; settings: Record<string, unknown>; active: boolean }

const service = (container: { resolve: <T>(key: string) => T }) =>
  container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)

/** Controlla che la categoria esista e non abbia già una regola (diversa da `exceptId`). */
export const validateCjCategoryRuleStep = createStep(
  "validate-cj-category-rule",
  async (input: { category_id?: string; except_id?: string }, { container }) => {
    if (!input.category_id) return new StepResponse(true)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "product_category", fields: ["id"], filters: { id: input.category_id } })
    if (!data.length) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Categoria non trovata")
    const existing = await service(container).listCjCategoryPricingRules({ category_id: input.category_id })
    if (existing.some((r) => r.id !== input.except_id)) {
      throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "Questa categoria ha già una regola: modificala invece di crearne un'altra")
    }
    return new StepResponse(true)
  }
)

export const createCjCategoryRuleStep = createStep(
  "create-cj-category-rule",
  async (input: CjCategoryRuleData, { container }) => {
    const rule = await service(container).createCjCategoryPricingRules({
      category_id: input.category_id,
      settings: input.settings as Record<string, unknown>,
      active: input.active,
    })
    return new StepResponse(rule, rule.id)
  },
  async (id, { container }) => {
    if (id) await service(container).deleteCjCategoryPricingRules(id)
  }
)

export const updateCjCategoryRuleStep = createStep(
  "update-cj-category-rule",
  async (input: { id: string } & Partial<CjCategoryRuleData>, { container }) => {
    const cj = service(container)
    const before = (await cj.retrieveCjCategoryPricingRule(input.id)) as unknown as Saved
    const rule = await cj.updateCjCategoryPricingRules({
      id: input.id,
      ...(input.category_id !== undefined ? { category_id: input.category_id } : {}),
      ...(input.settings !== undefined ? { settings: input.settings as Record<string, unknown> } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
    })
    return new StepResponse(rule, { id: before.id, category_id: before.category_id, settings: before.settings, active: before.active })
  },
  async (before, { container }) => {
    if (before) await service(container).updateCjCategoryPricingRules(before)
  }
)

export const deleteCjCategoryRuleStep = createStep(
  "delete-cj-category-rule",
  async (input: { id: string }, { container }) => {
    await service(container).softDeleteCjCategoryPricingRules(input.id)
    return new StepResponse({ id: input.id, deleted: true }, input.id)
  },
  async (id, { container }) => {
    if (id) await service(container).restoreCjCategoryPricingRules(id)
  }
)
