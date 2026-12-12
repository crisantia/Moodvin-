import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { estimateCjShippingStep } from "../steps/estimate-cj-shipping"
import { loadCjShippingTargetsStep, type LoadCjShippingTargetsInput } from "../steps/load-cj-shipping-targets"
import { saveCjShippingStep } from "../steps/save-cj-shipping"

/**
 * Ricalcola la spedizione CJ stimata (verso l'Italia) delle varianti CJ.
 * Costa fino a 5 chiamate CJ (10 punti l'una) per prodotto; le stime recenti
 * (meno di 7 giorni) si saltano se non si chiede `force` o varianti precise.
 */
export const refreshCjShippingWorkflow = createWorkflow(
  "refresh-cj-shipping",
  function (input: LoadCjShippingTargetsInput) {
    const targets = loadCjShippingTargetsStep(input)
    const estimated = estimateCjShippingStep(transform(targets, (t) => ({ groups: t.groups })))
    const saved = saveCjShippingStep(
      transform({ targets, estimated }, (d) => ({
        variants: d.targets.groups.flatMap((g) => g.variants.map((v) => ({ id: v.id, vid: v.vid }))),
        estimates: d.estimated.estimates,
      }))
    )
    return new WorkflowResponse(
      transform({ targets, estimated, saved }, (d) => ({
        products: d.targets.groups.length,
        updated: d.saved.updated,
        calls: d.estimated.calls,
        failed: d.estimated.failed,
        quota_exhausted: d.estimated.quota_exhausted,
      }))
    )
  }
)
