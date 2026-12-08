import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadPricingContext, loadPricingRows } from "../../../../../workflows/cj/helpers/pricing-data"
import type { AdminCjPricingVariantsParamsType } from "../validators"

/** GET /admin/cj/pricing/variants — costi, prezzi e margini delle varianti CJ. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const params = req.validatedQuery as unknown as AdminCjPricingVariantsParamsType
  const ctx = await loadPricingContext(req.scope)

  const q = params.q?.toLowerCase()
  const rows = (await loadPricingRows(req.scope, ctx))
    .filter((r) => !params.product_id || r.product_id === params.product_id)
    .filter(
      (r) =>
        !q ||
        [r.product_title, r.variant_title, r.sku, r.cj_vid].some((t) => (t ?? "").toLowerCase().includes(q))
    )
    .filter((r) => !params.only_low_margin || !r.margin || r.margin.below_min_margin)
    .sort((a, b) => a.product_title.localeCompare(b.product_title) || (a.variant_title ?? "").localeCompare(b.variant_title ?? ""))

  res.json({
    variants: rows.slice(params.offset, params.offset + params.limit),
    count: rows.length,
    offset: params.offset,
    limit: params.limit,
    settings: ctx.global,
    b2b_price_list_id: ctx.b2b_price_list_id,
  })
}
