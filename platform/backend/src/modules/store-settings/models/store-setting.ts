import { model } from "@medusajs/framework/utils"

/**
 * Interruttori del negozio (una sola riga). Il contenuto è uno StoreFlags
 * (utils/store-settings.ts), sempre normalizzato in lettura.
 */
export const StoreSetting = model.define("store_setting", {
  id: model.id({ prefix: "stset" }).primaryKey(),
  flags: model.json(),
})
