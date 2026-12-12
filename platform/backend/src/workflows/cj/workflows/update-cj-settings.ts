import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { CJ_SETTINGS_PREFIX, cjSettingsChanges, type CjSettingKey, type CjSettingsUpdate } from "../../../utils/cj/settings"
import { saveConfigValuesStep } from "../../app-config/steps/save-config-values"
import { invalidateCjSettingsStep } from "../steps/invalidate-cj-settings"

/** Evento dopo il salvataggio delle impostazioni CJ (mai con i valori segreti). */
export const CJ_SETTINGS_UPDATED_EVENT = "cj-settings.updated"

export type UpdateCjSettingsInput = {
  update: CjSettingsUpdate
  /** Utente Admin che salva (audit). */
  actor_id?: string | null
}

export type UpdateCjSettingsResult = { changed: CjSettingKey[] }

/**
 * "Impostazioni CJ" dall'Admin: salva i campi indicati (la chiave API cifrata),
 * cancella quelli da ripristinare (tornano a .env / predefinito), fa rileggere le
 * impostazioni al modulo CJ e lo notifica con un evento.
 * Compensazione: i valori precedenti vengono ripristinati e riletti.
 */
export const updateCjSettingsWorkflow = createWorkflow("update-cj-settings", function (input: UpdateCjSettingsInput) {
  const changes = transform({ input }, ({ input }) => cjSettingsChanges(input.update))

  saveConfigValuesStep({ changes, actor_id: input.actor_id })
  invalidateCjSettingsStep()

  const result = transform({ changes }, ({ changes }): UpdateCjSettingsResult => ({
    changed: changes.map((c) => c.path.slice(CJ_SETTINGS_PREFIX.length) as CjSettingKey),
  }))
  const eventData = transform({ result, input }, ({ result, input }) => ({
    changed: result.changed,
    actor_id: input.actor_id ?? null,
  }))
  emitEventStep({ eventName: CJ_SETTINGS_UPDATED_EVENT, data: eventData })

  return new WorkflowResponse(result)
})
