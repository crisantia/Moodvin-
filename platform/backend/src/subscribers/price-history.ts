import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { recordVariantPricesWorkflow } from "../workflows/price-history/record-variant-prices"

type EventData = { id?: string; ids?: string[]; price_set_ids?: string[] } | { id?: string }[]

type Query = {
  graph: (args: Record<string, unknown>) => Promise<{ data: Record<string, unknown>[] }>
}

/** Varianti toccate dall'evento (variante, prodotto o listino prezzi). */
const variantIdsFor = async (name: string, data: EventData, query: Query): Promise<string[]> => {
  const items = Array.isArray(data) ? data : [data]
  const ids = items.flatMap((d) => [d?.id, ...((d as { ids?: string[] })?.ids ?? [])]).filter(Boolean) as string[]

  if (name.startsWith("product-variant.")) return ids

  if (name.startsWith("product.")) {
    const { data: products } = await query.graph({ entity: "product", fields: ["variants.id"], filters: { id: ids } })
    return products.flatMap((p) => ((p.variants as { id: string }[] | undefined) ?? []).map((v) => v.id))
  }

  // Listini prezzi: dai price set indicati, oppure dai prezzi del listino.
  let priceSetIds = items.flatMap((d) => (d as { price_set_ids?: string[] })?.price_set_ids ?? [])
  if (!priceSetIds.length && ids.length) {
    const { data: prices } = await query.graph({
      entity: "price",
      fields: ["price_set_id"],
      filters: { price_list_id: ids },
      withDeleted: true,
    })
    priceSetIds = prices.map((p) => p.price_set_id as string).filter(Boolean)
  }
  if (!priceSetIds.length) return []
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id"],
    filters: { price_set: { id: [...new Set(priceSetIds)] } },
  })
  return variants.map((v) => v.id as string)
}

/**
 * Storico prezzi (Omnibus): quando cambia un prezzo o un listino sconto si
 * registra il nuovo prezzo effettivo. Mai bloccante: in caso di errore lo
 * recupera il job giornaliero (src/jobs/record-price-history.ts).
 */
export default async function recordPriceHistory({ event, container }: SubscriberArgs<EventData>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY) as unknown as Query
    const variantIds = await variantIdsFor(event.name, event.data, query)
    if (variantIds.length) {
      await recordVariantPricesWorkflow(container).run({ input: { variant_ids: variantIds } })
    }
  } catch (error) {
    logger.warn(`Storico prezzi non aggiornato per ${event.name}: ${(error as Error).message}`)
  }
}

export const config: SubscriberConfig = {
  event: [
    "product-variant.created",
    "product-variant.updated",
    "product.created",
    "product.updated",
    "price-list.created",
    "price-list.updated",
    "price-list.deleted",
    "price-list.prices_added",
    "price-list.prices_updated",
    "price-list.prices_removed",
  ],
  context: { subscriberId: "price-history-recorder" },
}
