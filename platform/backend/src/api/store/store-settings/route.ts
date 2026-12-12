import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { STORE_SETTINGS_MODULE, type StoreSettingsModuleService } from "../../../modules/store-settings"
import { publicStoreFlags } from "../../../utils/store-settings"

/**
 * GET /store/store-settings — solo gli interruttori pubblici del negozio.
 * Uguale per tutti i visitatori: si può tenere in cache (lo storefront la svuota
 * con l'etichetta "store-settings" quando l'Admin salva).
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const service = req.scope.resolve<StoreSettingsModuleService>(STORE_SETTINGS_MODULE)
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300")
  res.json({ flags: publicStoreFlags(await service.getFlags()) })
}
