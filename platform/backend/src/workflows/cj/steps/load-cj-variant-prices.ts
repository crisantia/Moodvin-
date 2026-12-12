import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { replaceBaseEurPrice, type PriceInput } from "../../../utils/cj/price-rows"

export type CjPriceUpdate = {
  variant_id: string
  amount: number
  /** true: prezzo scritto a mano (la regola non lo cambierà); false: prezzo dalla regola. */
  manual: boolean
}

/**
 * Prepara l'aggiornamento prezzi (sola lettura): verifica che le varianti siano
 * prodotti CJ e costruisce per ognuna la lista completa dei prezzi, cambiando
 * solo il prezzo base in euro.
 */
export const loadCjVariantPricesStep = createStep(
  "load-cj-variant-prices",
  async (input: { updates: CjPriceUpdate[] }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const amounts = new Map(input.updates.map((u) => [u.variant_id, u.amount]))
    for (const [id, amount] of amounts) {
      if (!(amount > 0) || !Number.isFinite(amount)) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `Prezzo non valido per la variante ${id}`)
      }
    }
    if (!amounts.size) return new StepResponse({ product_variants: [] as { id: string; prices: PriceInput[] }[] })

    const { data } = await query.graph({
      entity: "product_variant",
      fields: [
        "id",
        "cj_variant.id",
        "price_set.prices.id",
        "price_set.prices.amount",
        "price_set.prices.currency_code",
        "price_set.prices.min_quantity",
        "price_set.prices.max_quantity",
        "price_set.prices.rules_count",
        "price_set.prices.price_rules.attribute",
        "price_set.prices.price_rules.value",
        "price_set.prices.price_list_id",
      ],
      filters: { id: [...amounts.keys()] },
    })

    const missing = [...amounts.keys()].filter((id) => !data.some((v) => v.id === id && (v as { cj_variant?: unknown }).cj_variant))
    if (missing.length) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `Varianti non trovate o non CJ: ${missing.join(", ")}`)
    }

    return new StepResponse({
      product_variants: data.map((v) => ({
        id: v.id,
        prices: replaceBaseEurPrice(
          ((v as { price_set?: { prices?: unknown[] } }).price_set?.prices ?? []) as never,
          amounts.get(v.id)!
        ),
      })),
    })
  }
)
