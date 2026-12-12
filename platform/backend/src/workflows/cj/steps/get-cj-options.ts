import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"

/** Opzioni del modulo CJ (sandbox, pagamento automatico…) per le trasformazioni del workflow. */
export const getCjOptionsStep = createStep("get-cj-options", async (_: void, { container }) => {
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  const { sandbox = true, autoPay = false } = cj.getOptions()
  return new StepResponse({ sandbox, autoPay })
})
