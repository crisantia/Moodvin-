import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { recordAllVariantPrices } from "../workflows/price-history/record-all-prices"

/**
 * Prima registrazione dello storico prezzi (Omnibus) per tutte le varianti.
 * Idempotente: rilanciato registra solo i prezzi cambiati.
 *
 *   locale:  docker compose exec medusa yarn medusa exec ./src/scripts/price-history-seed.ts
 *   server:  sudo docker compose -f docker-compose.prod.yml exec medusa medusa exec ./src/scripts/price-history-seed.js
 */
export default async function priceHistorySeed({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { variants, recorded } = await recordAllVariantPrices(container)
  logger.info(`Storico prezzi: ${variants} varianti, ${recorded} prezzi registrati.`)
}
