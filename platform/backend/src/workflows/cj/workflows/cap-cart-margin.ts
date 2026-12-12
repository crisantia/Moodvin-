import { acquireLockStep, refreshPaymentCollectionForCartWorkflow, releaseLockStep } from "@medusajs/core-flows"
import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { capCartMarginStep } from "../steps/cap-cart-margin"

/**
 * Protezione del margine su un carrello (righe CJ), fuori dal flusso di
 * refreshCartItemsWorkflow: blocca il carrello, limita le rettifiche e
 * riallinea l'importo della payment collection al totale limitato (stessa
 * sequenza di refreshCartItemsWorkflow).
 *
 * Nel flusso normale la stessa logica gira nell'hook
 * refreshCartItemsWorkflow.beforeRefreshingPaymentCollection
 * (src/workflows/hooks/cart-margin-protection.ts). Questo workflow serve per
 * POST/DELETE /store/carts/:id/promotions, che ricalcola le promozioni con
 * updateCartPromotionsWorkflow senza hook dopo il calcolo
 * (middleware in src/api/store/carts/margin-protection.ts).
 */
export const capCartMarginWorkflow = createWorkflow("cap-cart-margin", (input: { cart_id: string }) => {
  acquireLockStep({ key: input.cart_id, timeout: 2, ttl: 10 })
  const result = capCartMarginStep(input)
  refreshPaymentCollectionForCartWorkflow.runAsStep({ input: { cart_id: input.cart_id } })
  releaseLockStep({ key: input.cart_id })
  return new WorkflowResponse(result)
})
