import type { MedusaContainer } from "@medusajs/framework/types"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../../modules/app-config"
import {
  CJ_DROPSHIPPING_MODULE,
  CJ_SETTINGS_TTL_MS,
  type CjDropshippingModuleService,
} from "../../../../modules/cj-dropshipping"
import { presentCjSettings, type CjSettingsView } from "../../../../utils/cj/settings"

export type AdminCjSettingsResponse = {
  settings: CjSettingsView
  /** false = SETTINGS_ENCRYPTION_KEY mancante: la chiave API non si può salvare dall'Admin. */
  encryption_available: boolean
  /** Entro quanti secondi le altre istanze del server vedono un salvataggio. */
  propagation_seconds: number
}

/** Impostazioni CJ lette ora dal database (mai la chiave API: solo se c'è e le ultime 4 cifre). */
export const loadCjSettingsResponse = async (scope: MedusaContainer): Promise<AdminCjSettingsResponse> => {
  const cj = scope.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  const appConfig = scope.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
  const state = await cj.getSettings({ fresh: true })
  return {
    settings: presentCjSettings(state, state.audit),
    encryption_available: appConfig.canEncrypt(),
    propagation_seconds: Math.round(CJ_SETTINGS_TTL_MS / 1000),
  }
}
