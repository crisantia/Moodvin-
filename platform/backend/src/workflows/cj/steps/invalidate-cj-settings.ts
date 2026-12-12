import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"

/**
 * Dopo un salvataggio delle impostazioni CJ: il modulo CJ di questa istanza le
 * rilegge subito (le altre entro CJ_SETTINGS_TTL_MS). Anche in compensazione,
 * perché i valori ripristinati devono tornare effettivi subito.
 */
export const invalidateCjSettingsStep = createStep(
  "invalidate-cj-settings",
  async (_: void, { container }) => {
    container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE).invalidateSettings()
    return new StepResponse(undefined, true)
  },
  async (_, { container }) => {
    container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE).invalidateSettings()
  }
)
