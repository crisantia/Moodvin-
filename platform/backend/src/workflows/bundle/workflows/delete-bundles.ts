import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { deleteBundlesStep } from "../steps/delete-bundles"

/**
 * Admin → elimina bundle. Nei carrelli aperti lo sconto sparisce al ricalcolo
 * successivo (il bundle non si trova più).
 */
export const deleteBundlesWorkflow = createWorkflow("delete-bundles", function (input: { ids: string[] }) {
  const ids = deleteBundlesStep(input.ids)
  return new WorkflowResponse(ids)
})
