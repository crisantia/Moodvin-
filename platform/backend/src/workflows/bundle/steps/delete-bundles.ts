import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { BUNDLE_MODULE } from "../../../modules/bundle"
import type BundleModuleService from "../../../modules/bundle/service"

/** Cancellazione logica (articoli compresi). Compensazione: ripristino. */
export const deleteBundlesStep = createStep(
  "delete-bundles",
  async (ids: string[], { container }) => {
    await container.resolve<BundleModuleService>(BUNDLE_MODULE).softDeleteBundles(ids)
    return new StepResponse(ids, ids)
  },
  async (ids, { container }) => {
    if (!ids?.length) return
    await container.resolve<BundleModuleService>(BUNDLE_MODULE).restoreBundles(ids)
  }
)
