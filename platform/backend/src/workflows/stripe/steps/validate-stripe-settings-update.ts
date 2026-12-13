import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../modules/app-config"
import {
  applyStripeUpdate,
  resolveStripeSettings,
  stripeConsistencyErrors,
  type StripeSettings,
  type StripeSettingsUpdate,
  stripeUpdateTouchesKeys,
} from "../../../utils/stripe/settings"
import { readSavedStripeSettings, stripeSettingsVersion } from "../../../utils/stripe/settings-source"

export type ValidateStripeSettingsUpdateInput = {
  update: StripeSettingsUpdate
  /** Livello ".env" con cui confrontare (le chiavi effettive dopo il salvataggio dipendono anche da questo). */
  env: Partial<StripeSettings>
}

/**
 * Controlla tutto PRIMA di scrivere (sotto il lock del gruppo "stripe"):
 * - versione: se l'Admin ha letto una versione diversa da quella attuale, 409
 *   (un altro salvataggio è arrivato nel frattempo: niente insiemi mescolati);
 * - coerenza delle chiavi effettive dopo l'aggiornamento (prefissi, test/live),
 *   solo se l'aggiornamento tocca le chiavi: un problema già presente nel .env
 *   non blocca il salvataggio dei loghi.
 * Il formato dei singoli campi è già validato da zod nella rotta.
 * Solo lettura: nessuna compensazione.
 */
export const validateStripeSettingsUpdateStep = createStep(
  "validate-stripe-settings-update",
  async (input: ValidateStripeSettingsUpdateInput, { container }) => {
    const appConfig = container.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
    const { saved, audit } = await readSavedStripeSettings(appConfig)

    if (input.update.version && input.update.version !== stripeSettingsVersion(audit)) {
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        "Le impostazioni Stripe sono state modificate da un'altra sessione dopo che le hai aperte. Ricarica la pagina e riprova."
      )
    }

    if (stripeUpdateTouchesKeys(input.update)) {
      const next = resolveStripeSettings(applyStripeUpdate(saved, input.update), input.env)
      const errors = stripeConsistencyErrors(next.values)
      if (errors.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, errors.join(" "))
    }
    return new StepResponse(undefined)
  }
)
