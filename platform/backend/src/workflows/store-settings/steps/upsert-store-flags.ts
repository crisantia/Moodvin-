import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { STORE_SETTINGS_MODULE, type StoreSettingsModuleService } from "../../../modules/store-settings"
import { mergeStoreFlags, type StoreFlags } from "../../../utils/store-settings"

export type UpsertStoreFlagsInput = { flags: Partial<StoreFlags> }

/** Per la compensazione: riga creata (da cancellare) o riga aggiornata con i valori di prima. */
type Previous = { id: string; created: true } | { id: string; created: false; flags: StoreFlags }

/**
 * Salva gli interruttori del negozio sull'unica riga (la crea se manca).
 * I campi assenti restano invariati. Compensazione: ripristina i valori precedenti.
 */
export const upsertStoreFlagsStep = createStep(
  "upsert-store-flags",
  async (input: UpsertStoreFlagsInput, { container }) => {
    const service = container.resolve<StoreSettingsModuleService>(STORE_SETTINGS_MODULE)
    const current = await service.getFlags()
    const flags = mergeStoreFlags(current, input.flags)
    const [row] = await service.listStoreSettings({}, { take: 1, order: { created_at: "DESC" } })

    if (row) {
      await service.updateStoreSettings({ id: row.id, flags })
      return new StepResponse(flags, { id: row.id, created: false, flags: current } as Previous)
    }
    const created = await service.createStoreSettings({ flags })
    return new StepResponse(flags, { id: created.id, created: true } as Previous)
  },
  async (previous, { container }) => {
    if (!previous) return
    const service = container.resolve<StoreSettingsModuleService>(STORE_SETTINGS_MODULE)
    if (previous.created) await service.deleteStoreSettings(previous.id)
    else await service.updateStoreSettings({ id: previous.id, flags: previous.flags })
  }
)
