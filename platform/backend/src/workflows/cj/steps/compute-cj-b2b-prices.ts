import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { loadPricingRows } from "../helpers/pricing-data"

export type CjB2bTarget = {
  variant_id: string
  price_set_id: string
  /** Prezzo B2B lordo; null = nessun prezzo B2B (sconto 0: vale il prezzo B2C). */
  amount: number | null
}

/**
 * Prezzi B2B attesi (sola lettura): prezzo B2C − sconto B2B (globale o della
 * categoria), mai sotto il margine minimo. Senza filtri: tutte le varianti CJ.
 */
export const computeCjB2bPricesStep = createStep(
  "compute-cj-b2b-prices",
  async (input: { variant_ids: string[] | null; product_ids: string[] | null }, { container }) => {
    const rows = await loadPricingRows(container, undefined, {
      ...(input.variant_ids ? { variant_ids: input.variant_ids } : {}),
      ...(input.product_ids ? { product_ids: input.product_ids } : {}),
    })
    const targets: CjB2bTarget[] = rows
      .filter((r) => r.variant_id && r.price_set_id)
      .map((r) => ({ variant_id: r.variant_id!, price_set_id: r.price_set_id!, amount: r.b2b_target_eur }))
    return new StepResponse({ targets })
  }
)
