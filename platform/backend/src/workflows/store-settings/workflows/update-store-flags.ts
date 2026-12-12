import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { upsertStoreFlagsStep, type UpsertStoreFlagsInput } from "../steps/upsert-store-flags"

/** Evento emesso dopo il salvataggio: lo storefront svuota la cache "store-settings". */
export const STORE_SETTINGS_UPDATED_EVENT = "store-settings.updated"

/** "Impostazioni negozio" dall'Admin: salva gli interruttori e avvisa lo storefront. */
export const updateStoreFlagsWorkflow = createWorkflow("update-store-flags", function (input: UpsertStoreFlagsInput) {
  const flags = upsertStoreFlagsStep(input)
  emitEventStep({ eventName: STORE_SETTINGS_UPDATED_EVENT, data: {} })
  return new WorkflowResponse(flags)
})
