import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"
import { prepareBundleCartItemsStep, type PrepareBundleCartItemsInput } from "../steps/prepare-bundle-cart-items"

/**
 * Storefront → "Aggiungi tutti al carrello". Aggiunge le righe del bundle con
 * i metadata del gruppo tramite addToCartWorkflow, che lancia il ricalcolo del
 * carrello: lì l'hook crea le rettifiche dello sconto. Se l'aggiunta fallisce,
 * la compensazione di addToCartWorkflow toglie le righe.
 */
export const addBundleToCartWorkflow = createWorkflow("add-bundle-to-cart", function (input: PrepareBundleCartItemsInput) {
  const prepared = prepareBundleCartItemsStep(input)
  const addInput = transform({ input, prepared }, ({ input, prepared }) => ({
    cart_id: input.cart_id,
    items: prepared.items,
  }))
  addToCartWorkflow.runAsStep({ input: addInput })
  return new WorkflowResponse({ bundle_group_id: prepared.bundle_group_id })
})
