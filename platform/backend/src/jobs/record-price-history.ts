import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { recordAllVariantPrices } from "../workflows/price-history/record-all-prices"

/**
 * Ogni notte (e all'ora piena) registra i prezzi effettivi di tutte le varianti:
 * cattura gli sconti che iniziano o finiscono per data, senza eventi.
 * Registra solo i prezzi cambiati, quindi è leggero.
 */
export default async function recordPriceHistoryJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { variants, recorded } = await recordAllVariantPrices(container)
  logger.info(`Storico prezzi: ${variants} varianti controllate, ${recorded} prezzi nuovi registrati.`)
}

export const config = {
  name: "record-price-history",
  // Ogni ora: gli sconti dei listini hanno data e ora di inizio/fine.
  schedule: "5 * * * *",
}
