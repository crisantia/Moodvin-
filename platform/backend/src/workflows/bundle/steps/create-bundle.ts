import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { BUNDLE_MODULE } from "../../../modules/bundle"
import type BundleModuleService from "../../../modules/bundle/service"
import { normalizeBundleItems, type BundleInput } from "../../../utils/bundle/rules"

/** Crea bundle e articoli. Compensazione: cancella il bundle (gli articoli seguono). */
export const createBundleStep = createStep(
  "create-bundle",
  async (input: BundleInput, { container }) => {
    const service = container.resolve<BundleModuleService>(BUNDLE_MODULE)
    const bundle = await service.createBundles({
      title: input.title.trim(),
      active: input.active ?? true,
      discount_type: input.discount_type,
      discount_value: input.discount_value,
      currency_code: (input.currency_code ?? "eur").toLowerCase(),
      starts_at: input.starts_at ? new Date(input.starts_at) : null,
      ends_at: input.ends_at ? new Date(input.ends_at) : null,
    })
    await service.createBundleItems(normalizeBundleItems(input.items).map((i) => ({ ...i, bundle_id: bundle.id })))
    return new StepResponse({ id: bundle.id }, bundle.id)
  },
  async (id, { container }) => {
    if (!id) return
    await container.resolve<BundleModuleService>(BUNDLE_MODULE).deleteBundles(id)
  }
)
