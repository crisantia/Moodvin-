import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { BUNDLE_MODULE } from "../../../modules/bundle"
import type BundleModuleService from "../../../modules/bundle/service"
import { normalizeBundleItems, type BundleInput } from "../../../utils/bundle/rules"

export type UpdateBundleStepInput = { id: string; data: BundleInput }

type Snapshot = {
  id: string
  fields: {
    title: string
    active: boolean
    discount_type: "percentage" | "fixed"
    discount_value: number
    currency_code: string
    starts_at: Date | null
    ends_at: Date | null
  }
  old_item_ids: string[]
  new_item_ids: string[]
}

/**
 * Aggiorna il bundle e sostituisce gli articoli (i vecchi si cancellano in modo
 * logico). Compensazione: valori precedenti, nuovi articoli eliminati, vecchi ripristinati.
 */
export const updateBundleStep = createStep(
  "update-bundle",
  async ({ id, data }: UpdateBundleStepInput, { container }) => {
    const service = container.resolve<BundleModuleService>(BUNDLE_MODULE)
    const current = await service.retrieveBundle(id, { relations: ["items"] })
    const snapshot: Snapshot = {
      id,
      fields: {
        title: current.title,
        active: current.active,
        discount_type: current.discount_type,
        discount_value: Number(current.discount_value),
        currency_code: current.currency_code,
        starts_at: current.starts_at ?? null,
        ends_at: current.ends_at ?? null,
      },
      old_item_ids: (current.items ?? []).map((i) => i.id),
      new_item_ids: [],
    }
    await service.updateBundles({
      id,
      title: data.title.trim(),
      active: data.active ?? current.active,
      discount_type: data.discount_type,
      discount_value: data.discount_value,
      currency_code: (data.currency_code ?? current.currency_code).toLowerCase(),
      starts_at: data.starts_at ? new Date(data.starts_at) : null,
      ends_at: data.ends_at ? new Date(data.ends_at) : null,
    })
    if (snapshot.old_item_ids.length) await service.softDeleteBundleItems(snapshot.old_item_ids)
    const created = await service.createBundleItems(normalizeBundleItems(data.items).map((i) => ({ ...i, bundle_id: id })))
    snapshot.new_item_ids = created.map((i) => i.id)
    return new StepResponse({ id }, snapshot)
  },
  async (snapshot, { container }) => {
    if (!snapshot) return
    const service = container.resolve<BundleModuleService>(BUNDLE_MODULE)
    if (snapshot.new_item_ids.length) await service.deleteBundleItems(snapshot.new_item_ids)
    if (snapshot.old_item_ids.length) await service.restoreBundleItems(snapshot.old_item_ids)
    await service.updateBundles({ id: snapshot.id, ...snapshot.fields })
  }
)
