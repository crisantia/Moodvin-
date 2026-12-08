import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

type LevelInput = { inventory_item_id: string; location_id: string; stocked_quantity: number }

/**
 * Giacenze iniziali dei prodotti importati nel magazzino. Nessuna operazione se
 * la lista è vuota. Compensazione: elimina i livelli creati.
 */
export const createCjInventoryLevelsStep = createStep(
  "create-cj-inventory-levels",
  async (input: { levels: LevelInput[] }, { container }) => {
    if (!input.levels.length) return new StepResponse([] as string[], [] as string[])
    const inventory = container.resolve(Modules.INVENTORY)
    const created = await inventory.createInventoryLevels(input.levels)
    const ids = created.map((level) => level.id)
    return new StepResponse(ids, ids)
  },
  async (ids, { container }) => {
    if (!ids?.length) return
    const inventory = container.resolve(Modules.INVENTORY)
    await inventory.deleteInventoryLevels(ids)
  }
)
