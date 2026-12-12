import { MedusaService } from "@medusajs/framework/utils"
import { normalizeStoreFlags, type StoreFlags } from "../../utils/store-settings"
import { StoreSetting } from "./models"

/**
 * Interruttori del negozio gestiti dall'Admin. Le scritture passano dal
 * workflow update-store-flags (src/workflows/store-settings), non da qui.
 */
class StoreSettingsModuleService extends MedusaService({ StoreSetting }) {
  /** Impostazioni correnti, sempre complete (predefiniti se non c'è ancora nulla di salvato). */
  async getFlags(): Promise<StoreFlags> {
    const [row] = await this.listStoreSettings({}, { take: 1, order: { created_at: "DESC" } })
    return normalizeStoreFlags(row?.flags)
  }
}

export default StoreSettingsModuleService
