import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { updateCjVariantPricesWorkflow } from "../../../../../workflows/cj/workflows/update-cj-variant-prices"
import type { AdminCjUpdatePricesType } from "../validators"

/**
 * POST /admin/cj/pricing/prices { updates: [{ variant_id, amount }] } — prezzi EUR
 * IVA inclusa scritti a mano (diventano "manuali"), tutti o nessuno; il prezzo
 * B2B si riallinea.
 */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjUpdatePricesType>, res: MedusaResponse) => {
  const updates = req.validatedBody.updates.map((u) => ({
    variant_id: u.variant_id,
    amount: Math.round(u.amount * 100) / 100,
    manual: true,
  }))
  const { result } = await updateCjVariantPricesWorkflow(req.scope).run({ input: { updates } })
  res.json(result)
}
