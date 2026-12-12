import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { BundleInput } from "../../../utils/bundle/rules"
import { createBundleStep } from "../steps/create-bundle"
import { validateBundleStep } from "../steps/validate-bundle"

/** Admin → nuovo bundle (validazione, poi bundle e articoli). */
export const createBundleWorkflow = createWorkflow("create-bundle", function (input: BundleInput) {
  validateBundleStep(input)
  const bundle = createBundleStep(input)
  return new WorkflowResponse(bundle)
})
