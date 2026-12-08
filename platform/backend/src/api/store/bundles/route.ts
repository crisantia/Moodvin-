import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BUNDLE_MODULE } from "../../../modules/bundle"
import type BundleModuleService from "../../../modules/bundle/service"
import { STORE_SETTINGS_MODULE } from "../../../modules/store-settings"
import type StoreSettingsModuleService from "../../../modules/store-settings/service"
import { loadStoreBundles } from "./helpers"
import type { StoreListBundlesParamsType } from "./validators"

/**
 * GET /store/bundles?product_id=&region_id=&country_code=
 * Bundle attivi che contengono il prodotto (prima quelli in cui è il principale),
 * con prezzi della region e conti lordo/netto. Lista vuota se bundles_enabled è spento.
 */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const { product_id, region_id, country_code } = req.validatedQuery as unknown as StoreListBundlesParamsType
  const flags = await req.scope.resolve<StoreSettingsModuleService>(STORE_SETTINGS_MODULE).getFlags()
  if (!flags.bundles_enabled) return res.json({ bundles: [] })

  const service = req.scope.resolve<BundleModuleService>(BUNDLE_MODULE)
  const items = await service.listBundleItems({ product_id }, { select: ["id", "is_main", "bundle_id"], take: 200 })
  const mainOf = new Map<string, boolean>()
  for (const i of items as unknown as { bundle_id: string; is_main: boolean }[]) {
    mainOf.set(i.bundle_id, (mainOf.get(i.bundle_id) ?? false) || i.is_main)
  }
  if (!mainOf.size) return res.json({ bundles: [] })

  const rows = await service.listBundles({ id: [...mainOf.keys()], active: true }, { relations: ["items"] })
  rows.sort((a, b) => Number(mainOf.get(b.id)) - Number(mainOf.get(a.id)) || +new Date(b.created_at) - +new Date(a.created_at))

  const bundles = await loadStoreBundles(req.scope, rows, {
    region_id,
    country_code,
    customer_id: req.auth_context?.actor_id ?? null,
    sales_channel_ids: req.publishable_key_context?.sales_channel_ids ?? [],
  })
  res.json({ bundles })
}
