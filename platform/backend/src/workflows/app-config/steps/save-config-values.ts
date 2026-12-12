import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  APP_CONFIG_MODULE,
  type AppConfigModuleService,
  type ConfigChange,
  type ConfigScope,
  type ConfigSnapshot,
  DEFAULT_CONFIG_SCOPE,
} from "../../../modules/app-config"

export type SaveConfigValuesInput = {
  changes: ConfigChange[]
  scope?: ConfigScope
  /** Utente Admin che salva (audit: updated_by). */
  actor_id?: string | null
}

type Compensation = { scope: ConfigScope; snapshots: ConfigSnapshot[] }

/**
 * Salva impostazioni nel modulo appConfig (value null = elimina, si torna a
 * .env / predefinito). I segreti si cifrano nel servizio.
 * Compensazione: rimette ogni percorso com'era (valore cifrato, autore, o assenza della riga).
 */
export const saveConfigValuesStep = createStep(
  "save-config-values",
  async (input: SaveConfigValuesInput, { container }) => {
    const service = container.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
    const scope = input.scope ?? DEFAULT_CONFIG_SCOPE
    const paths = [...new Set(input.changes.map((c) => c.path))]
    const snapshots = await service.snapshot(paths, scope)
    await service.applyChanges(input.changes, { scope, actor_id: input.actor_id ?? null })
    return new StepResponse(paths, { scope, snapshots } as Compensation)
  },
  async (previous, { container }) => {
    if (!previous) return
    const service = container.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
    await service.restore(previous.snapshots, previous.scope)
  }
)
