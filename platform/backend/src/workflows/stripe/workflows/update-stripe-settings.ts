import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, emitEventStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import {
  STRIPE_SETTINGS_PREFIX,
  type StripeSettingKey,
  type StripeSettings,
  stripeSettingsChanges,
  type StripeSettingsUpdate,
} from "../../../utils/stripe/settings"
import { saveConfigValuesStep } from "../../app-config/steps/save-config-values"
import { validateStripeSettingsUpdateStep } from "../steps/validate-stripe-settings-update"

/**
 * Evento dopo il salvataggio (mai con i valori). Lo ascolta storefront-revalidate,
 * che svuota l'etichetta "payment-config" dello storefront.
 */
export const STRIPE_SETTINGS_UPDATED_EVENT = "stripe-settings.updated"

/** Un salvataggio alla volta per il gruppo "stripe" (anche tra istanze, con il locking su Redis in produzione). */
export const STRIPE_SETTINGS_LOCK_KEY = "app-config:stripe"

export type UpdateStripeSettingsInput = {
  update: StripeSettingsUpdate
  /** Livello ".env" (STRIPE_*), per controllare le chiavi effettive dopo il salvataggio. */
  env: Partial<StripeSettings>
  /** Utente Admin che salva (audit). */
  actor_id?: string | null
}

export type UpdateStripeSettingsResult = { changed: StripeSettingKey[] }

/**
 * "Impostazioni → Stripe" dall'Admin, tutto o niente:
 * 1. lock del gruppo (salvataggi concorrenti in fila; compensazione = rilascio);
 * 2. validazione completa prima di scrivere (versione, prefissi, test/live);
 * 3. scrittura di tutti i campi in UNA transazione (segreti cifrati, storico
 *    chi/cosa/quando); compensazione = ripristino dei valori precedenti;
 * 4. rilascio del lock;
 * 5. evento: Medusa lo pubblica solo se il workflow riesce, quindi cache dello
 *    storefront svuotata solo dopo il commit; un errore di revalidate viene solo
 *    registrato nei log (subscriber), non annulla il salvataggio.
 * Le cache in memoria (provider, rotta Store) rileggono da sole: appConfig cambia
 * revisione dopo il commit (o dopo il ripristino).
 */
export const updateStripeSettingsWorkflow = createWorkflow(
  "update-stripe-settings",
  function (input: UpdateStripeSettingsInput) {
    acquireLockStep({ key: STRIPE_SETTINGS_LOCK_KEY, timeout: 10, ttl: 30 })

    validateStripeSettingsUpdateStep({ update: input.update, env: input.env })

    const changes = transform({ input }, ({ input }) => stripeSettingsChanges(input.update))
    saveConfigValuesStep({ changes, actor_id: input.actor_id })

    releaseLockStep({ key: STRIPE_SETTINGS_LOCK_KEY })

    const result = transform({ changes }, ({ changes }): UpdateStripeSettingsResult => ({
      changed: changes.map((c) => c.path.slice(STRIPE_SETTINGS_PREFIX.length) as StripeSettingKey),
    }))
    const eventData = transform({ result, input }, ({ result, input }) => ({
      changed: result.changed,
      actor_id: input.actor_id ?? null,
    }))
    emitEventStep({ eventName: STRIPE_SETTINGS_UPDATED_EVENT, data: eventData })

    return new WorkflowResponse(result)
  }
)
