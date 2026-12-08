import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { updateBundleStep, type UpdateBundleStepInput } from "../steps/update-bundle"
import { validateBundleStep } from "../steps/validate-bundle"

/** Admin → modifica di un bundle (dati completi: gli articoli si sostituiscono). */
export const updateBundleWorkflow = createWorkflow("update-bundle", function (input: UpdateBundleStepInput) {
  validateBundleStep(input.data)
  const bundle = updateBundleStep(input)
  return new WorkflowResponse(bundle)
})
