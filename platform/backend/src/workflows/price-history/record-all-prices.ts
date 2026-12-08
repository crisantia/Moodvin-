import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { recordVariantPricesWorkflow } from "./record-variant-prices"

const BATCH = 200

/**
 * Registra i prezzi di tutte le varianti, a lotti. Usato dal job giornaliero
 * (copre sconti con data di inizio/fine e listini eliminati) e dal seed iniziale.
 */
export const recordAllVariantPrices = async (container: MedusaContainer): Promise<{ variants: number; recorded: number }> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  let variants = 0
  let recorded = 0
  for (let skip = 0; ; skip += BATCH) {
    const { data } = await query.graph({ entity: "product_variant", fields: ["id"], pagination: { skip, take: BATCH } })
    if (!data.length) break
    const { result } = await recordVariantPricesWorkflow(container).run({ input: { variant_ids: data.map((v) => v.id) } })
    variants += data.length
    recorded += result.recorded
    if (data.length < BATCH) break
  }
  return { variants, recorded }
}
