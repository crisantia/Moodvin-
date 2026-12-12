import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import { withInventories } from "../../../utils/cj/import-helpers"

/**
 * Legge il prodotto da CJ con le giacenze per variante (sola lettura, nessuna
 * compensazione). Il dettaglio di CJ non include le giacenze: arrivano da una
 * seconda chiamata per prodotto (una sola, per tutte le varianti).
 */
export const fetchCjProductStep = createStep("fetch-cj-product", async (input: { pid: string }, { container }) => {
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  const client = await cj.getClient()
  const product = await client.getProduct(input.pid)
  const inventories = await client.getInventoryByPid(input.pid)
  return new StepResponse(withInventories(product, inventories))
})
