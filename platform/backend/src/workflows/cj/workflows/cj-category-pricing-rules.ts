import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  createCjCategoryRuleStep,
  deleteCjCategoryRuleStep,
  updateCjCategoryRuleStep,
  validateCjCategoryRuleStep,
  type CjCategoryRuleData,
} from "../steps/cj-category-pricing-rules"

/** Regole di prezzo per categoria. I prezzi non cambiano finché non si usa "Applica regola". */
export const createCjCategoryRuleWorkflow = createWorkflow("create-cj-category-rule", function (input: CjCategoryRuleData) {
  validateCjCategoryRuleStep(transform(input, (i) => ({ category_id: i.category_id })))
  return new WorkflowResponse(createCjCategoryRuleStep(input))
})

export const updateCjCategoryRuleWorkflow = createWorkflow(
  "update-cj-category-rule",
  function (input: { id: string } & Partial<CjCategoryRuleData>) {
    validateCjCategoryRuleStep(transform(input, (i) => ({ category_id: i.category_id, except_id: i.id })))
    return new WorkflowResponse(updateCjCategoryRuleStep(input))
  }
)

export const deleteCjCategoryRuleWorkflow = createWorkflow("delete-cj-category-rule", function (input: { id: string }) {
  return new WorkflowResponse(deleteCjCategoryRuleStep(input))
})
