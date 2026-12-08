import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { checkPriceList, checkPromotion } from "../../../../workflows/cj/helpers/margin-check"
import { isMarginProtectionOn } from "../../../../workflows/cj/helpers/margin-data"
import type { AdminCjMarginCheckParamsType } from "./validators"

/**
 * GET /admin/cj/margin-check?price_list_id=… | ?promotion_id=…
 * Avvisi di margine per i widget dell'Admin (listino e promozione): varianti
 * CJ il cui prezzo, con il listino o nel caso peggiore della promozione,
 * scende sotto il prezzo pavimento (costo atterrato + margine minimo, IVA e
 * commissioni comprese). Sola lettura.
 */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const params = req.validatedQuery as unknown as AdminCjMarginCheckParamsType
  const margin_protection = await isMarginProtectionOn(req.scope)

  if (params.price_list_id) {
    const { price_list, checked, breaches } = await checkPriceList(req.scope, params.price_list_id)
    res.json({ kind: "price_list", margin_protection, price_list, checked, breaches })
    return
  }
  const { promotion, checked, risks } = await checkPromotion(req.scope, params.promotion_id as string)
  res.json({
    kind: "promotion",
    margin_protection,
    promotion: promotion ? { id: promotion.id, code: promotion.code, type: promotion.type, status: promotion.status ?? null } : null,
    checked,
    risks,
  })
}
