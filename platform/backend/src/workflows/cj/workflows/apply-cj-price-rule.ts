import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { computeCjRulePricesStep } from "../steps/compute-cj-rule-prices"
import { updateCjVariantPricesWorkflow } from "./update-cj-variant-prices"

export type ApplyCjPriceRuleInput = { variant_ids: string[]; override_manual?: boolean }

/**
 * "Applica regola": porta i prezzi B2C al valore della gerarchia di regole e
 * riallinea i prezzi B2B di tutte le varianti scelte. Idempotente.
 */
export const applyCjPriceRuleWorkflow = createWorkflow("apply-cj-price-rule", function (input: ApplyCjPriceRuleInput) {
  const computed = computeCjRulePricesStep(
    transform(input, (i) => ({ variant_ids: i.variant_ids, override_manual: !!i.override_manual }))
  )
  const result = updateCjVariantPricesWorkflow.runAsStep({
    input: transform({ computed, input }, (d) => ({ updates: d.computed.updates, b2b_variant_ids: d.input.variant_ids })),
  })
  return new WorkflowResponse(
    transform({ computed, result }, (d) => ({
      updated: d.result.updated,
      b2b_updated: d.result.b2b_updated,
      skipped_manual: d.computed.skipped_manual,
      prices: d.computed.updates.map((u) => ({ variant_id: u.variant_id, amount: u.amount })),
    }))
  )
})
