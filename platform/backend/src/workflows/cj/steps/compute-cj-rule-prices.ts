import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { loadPricingRows } from "../helpers/pricing-data"
import type { CjPriceUpdate } from "./load-cj-variant-prices"

/**
 * Prezzi dalla gerarchia di regole (sola lettura): manuale > categoria > globale.
 * I prezzi manuali restano, salvo `override_manual` (che li riporta alla regola).
 * Restituisce solo i cambiamenti reali: rieseguire non cambia nulla (idempotente).
 */
export const computeCjRulePricesStep = createStep(
  "compute-cj-rule-prices",
  async (input: { variant_ids: string[]; override_manual: boolean }, { container }) => {
    const rows = await loadPricingRows(container, undefined, { variant_ids: input.variant_ids })
    const missing = input.variant_ids.filter((id) => !rows.some((r) => r.variant_id === id))
    if (missing.length) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `Varianti non trovate o non CJ: ${missing.join(", ")}`)
    }
    const updates: CjPriceUpdate[] = rows
      .filter((r) => !r.manual_price || input.override_manual)
      .filter((r) => r.price_eur !== r.rule_price_eur || r.manual_price)
      .map((r) => ({ variant_id: r.variant_id!, amount: r.rule_price_eur, manual: false }))
    return new StepResponse({
      updates,
      skipped_manual: input.override_manual ? 0 : rows.filter((r) => r.manual_price).length,
    })
  }
)
