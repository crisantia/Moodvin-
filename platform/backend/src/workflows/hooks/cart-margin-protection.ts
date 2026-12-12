import { refreshCartItemsWorkflow } from "@medusajs/core-flows"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { applyCartMarginCapSafely, restoreCartMarginCap } from "../cj/steps/cap-cart-margin"
import { applyBundleAdjustmentsSafely, restoreBundleAdjustments } from "../bundle/helpers/cart-adjustments"

/**
 * Protezione del margine (docs/adr/0003-cj-dropshipping.md, "Protezione del margine").
 *
 * Punto di estensione: hook beforeRefreshingPaymentCollection di
 * refreshCartItemsWorkflow. Gira dopo updateCartPromotionsWorkflow (rettifiche
 * delle promozioni già calcolate e salvate, anche il ricalcolo dopo la
 * spedizione), dentro il lock del carrello e prima che si aggiorni l'importo
 * della payment collection: il cliente paga il totale già limitato.
 * refreshCartItemsWorkflow è usato da aggiunta/modifica/rimozione righe,
 * updateCart (compresi i codici sconto dallo storefront), metodo di
 * spedizione e trasferimento del cliente.
 *
 * Medusa ammette un solo gestore per hook: qui si ricalcola prima lo sconto dei
 * bundle (docs/adr/0004-bundle.md, già entro il pavimento), poi il limite del
 * margine su tutte le rettifiche della riga.
 */
refreshCartItemsWorkflow.hooks.beforeRefreshingPaymentCollection(
  async ({ input }, { container }) => {
    const bundle = await applyBundleAdjustmentsSafely(container, input.cart_id)
    const { result, previous } = await applyCartMarginCapSafely(container, input.cart_id)
    return new StepResponse(result, { margin: previous, bundle: bundle.previous })
  },
  async (previous, { container }) => {
    await restoreCartMarginCap(container, previous?.margin)
    await restoreBundleAdjustments(container, previous?.bundle)
  }
)
