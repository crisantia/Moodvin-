import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { capCartMarginWorkflow } from "../../../workflows/cj/workflows/cap-cart-margin"

/**
 * Protezione del margine per POST/DELETE /store/carts/:id/promotions.
 *
 * Questa rotta di Medusa ricalcola le promozioni con updateCartPromotionsWorkflow,
 * che non ha hook dopo il calcolo delle rettifiche (gli hook validate e
 * setPromotionContext girano prima). Lo storefront usa updateCart (coperto
 * dall'hook di refreshCartItemsWorkflow), ma la rotta è pubblica: qui, quando
 * la rotta risponde, si lancia capCartMarginWorkflow (limite + payment
 * collection) e, se ha limitato qualcosa, si rilegge il carrello con gli
 * stessi campi richiesti. Un errore non blocca mai la risposta.
 */
export const capMarginAfterPromotions = (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const original = res.json.bind(res)
  const cartId = req.params.id

  res.json = ((body: unknown) => {
    if (res.statusCode >= 400 || !cartId) return original(body)
    void (async () => {
      let out = body
      try {
        const { result } = await capCartMarginWorkflow(req.scope).run({ input: { cart_id: cartId } })
        if (result?.capped_items.length && body && typeof body === "object") {
          const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
          const { data } = await query.graph({
            entity: "cart",
            fields: req.queryConfig?.fields?.length ? req.queryConfig.fields : ["*"],
            filters: { id: cartId },
          })
          if (data[0]) out = { ...(body as Record<string, unknown>), cart: data[0] }
        }
      } catch (e) {
        req.scope
          .resolve(ContainerRegistrationKeys.LOGGER)
          .warn(`[margin-protection] carrello ${cartId}: limite non applicato (${e instanceof Error ? e.message : String(e)})`)
      }
      original(out)
    })()
    return res
  }) as MedusaResponse["json"]

  next()
}
