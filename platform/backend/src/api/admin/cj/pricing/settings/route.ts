import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { CJ_DROPSHIPPING_MODULE } from "../../../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../../../modules/cj-dropshipping/service"
import type { PricingSettings } from "../../../../../utils/cj/pricing"
import type { AdminCjPricingSettingsType } from "../validators"

/** GET /admin/cj/pricing/settings — regole di prezzo (salvate o, in mancanza, dal .env). */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const cj = req.scope.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  res.json({ settings: await cj.getPricingSettings() })
}

/** POST /admin/cj/pricing/settings — salva le regole (i campi assenti restano invariati). */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjPricingSettingsType>, res: MedusaResponse) => {
  const cj = req.scope.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  res.json({ settings: await cj.savePricingSettings(req.validatedBody as Partial<PricingSettings>) })
}
