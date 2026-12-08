import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { addBundleToCartWorkflow } from "../../../../../workflows/bundle"
import type { StoreAddBundleToCartType } from "../../../bundles/validators"

/**
 * POST /store/carts/:id/bundles — "Aggiungi tutti al carrello".
 * Lo sconto lo crea il ricalcolo del carrello (rettifiche bundle, ADR 0004).
 */
export const POST = async (req: MedusaRequest<StoreAddBundleToCartType>, res: MedusaResponse) => {
  const { result } = await addBundleToCartWorkflow(req.scope).run({
    input: { cart_id: req.params.id, ...req.validatedBody },
  })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "currency_code",
      "total",
      "subtotal",
      "item_total",
      "discount_total",
      "discount_subtotal",
      "items.id",
      "items.variant_id",
      "items.quantity",
      "items.unit_price",
      "items.metadata",
      "items.adjustments.id",
      "items.adjustments.amount",
      "items.adjustments.code",
      "items.adjustments.description",
      "items.adjustments.provider_id",
      "items.adjustments.metadata",
    ],
    filters: { id: req.params.id },
  })
  res.json({ cart: data[0], bundle_group_id: result.bundle_group_id })
}
