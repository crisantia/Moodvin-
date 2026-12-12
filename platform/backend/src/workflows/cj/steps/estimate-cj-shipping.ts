import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import { CjApiError } from "../../../modules/cj-dropshipping/lib/errors"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import { chooseLogistic } from "../../../utils/cj/order-mapper"
import { assignShipping, freightSamples, type ShippingEstimate, type VariantWeight } from "../../../utils/cj/shipping-estimate"

export type EstimateCjShippingInput = {
  groups: { from_country_code: string; variants: VariantWeight[] }[]
  /** Paese di destinazione principale (predefinito IT). */
  destination_country?: string
  /** Massimo di chiamate per gruppo (10 punti CJ ciascuna). */
  max_samples?: number
}

export type EstimateCjShippingOutput = {
  estimates: Record<string, ShippingEstimate>
  calls: number
  failed: number
  quota_exhausted: boolean
}

/**
 * Stima la spedizione CJ (sola lettura, nessuna compensazione). Sempre
 * "al meglio": un errore o la quota finita non fermano il flusso, le varianti
 * senza stima restano senza (il prezzo usa solo il costo del prodotto).
 */
export const estimateCjShippingStep = createStep(
  "estimate-cj-shipping",
  async (input: EstimateCjShippingInput, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const out: EstimateCjShippingOutput = { estimates: {}, calls: 0, failed: 0, quota_exhausted: false }
    if (!(await cj.isConfigured())) return new StepResponse(out)

    const client = await cj.getClient()
    const preferred = (await cj.getOptions()).logisticName
    const destination = (input.destination_country ?? "IT").toUpperCase()

    for (const group of input.groups) {
      if (out.quota_exhausted) break
      const sampled: Record<string, ShippingEstimate> = {}
      for (const vid of freightSamples(group.variants, input.max_samples ?? 5)) {
        try {
          out.calls++
          const options = await client.calculateFreight({
            startCountryCode: group.from_country_code.toUpperCase(),
            endCountryCode: destination,
            products: [{ vid, quantity: 1 }],
          })
          const chosen = chooseLogistic(options ?? [], preferred)
          const usd = Number(chosen?.totalPostageFee ?? chosen?.logisticPrice)
          if (chosen && Number.isFinite(usd)) sampled[vid] = { usd, logistic: chosen.logisticName }
          else out.failed++
        } catch (error) {
          out.failed++
          if (error instanceof CjApiError && error.isQuotaExhausted) {
            out.quota_exhausted = true
            break
          }
        }
      }
      Object.assign(out.estimates, assignShipping(group.variants, sampled))
    }
    return new StepResponse(out)
  }
)
