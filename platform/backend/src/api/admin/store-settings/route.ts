import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { STORE_SETTINGS_MODULE, type StoreSettingsModuleService } from "../../../modules/store-settings"
import { updateStoreFlagsWorkflow } from "../../../workflows/store-settings/workflows/update-store-flags"
import type { AdminUpdateStoreSettingsType } from "./validators"

/** GET /admin/store-settings — tutti gli interruttori del negozio (predefiniti se mai salvati). */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const service = req.scope.resolve<StoreSettingsModuleService>(STORE_SETTINGS_MODULE)
  res.json({ flags: await service.getFlags() })
}

/** POST /admin/store-settings — salva gli interruttori indicati (gli altri restano invariati). */
export const POST = async (req: AuthenticatedMedusaRequest<AdminUpdateStoreSettingsType>, res: MedusaResponse) => {
  const { result } = await updateStoreFlagsWorkflow(req.scope).run({ input: { flags: req.validatedBody } })
  res.json({ flags: result })
}
