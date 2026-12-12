import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"
import { chooseLogistic } from "../../../utils/cj/order-mapper"

export type ChooseCjLogisticInput = {
  fromCountryCode: string
  toCountryCode: string
  zip?: string | null
  products: { vid: string; quantity: number }[]
}

/**
 * Corriere CJ: quello configurato (CJ_LOGISTIC_NAME) se c'è, altrimenti il più
 * economico tra quelli che CJ propone per questa spedizione. Solo lettura.
 */
export const chooseCjLogisticStep = createStep(
  "choose-cj-logistic",
  async (input: ChooseCjLogisticInput, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const preferred = (await cj.getOptions()).logisticName
    if (preferred) return new StepResponse(preferred)

    const options = await (await cj.getClient()).calculateFreight({
      startCountryCode: input.fromCountryCode,
      endCountryCode: input.toCountryCode.toUpperCase(),
      zip: input.zip || undefined,
      products: input.products,
    })
    const chosen = chooseLogistic(options, preferred)
    if (!chosen) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `CJ non spedisce da ${input.fromCountryCode} a ${input.toCountryCode.toUpperCase()} per questi prodotti`
      )
    }
    return new StepResponse(chosen.logisticName)
  }
)
