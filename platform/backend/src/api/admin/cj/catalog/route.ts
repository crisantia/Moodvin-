import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { toCatalogItem } from "../../../../utils/cj/import-helpers"
import { cjServiceOr400, sendCjError } from "../products/helpers"
import type { AdminCjCatalogParamsType } from "../products/validators"

/** GET /admin/cj/catalog?q=&page=&size=&country= — ricerca nel catalogo CJ. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const cj = await cjServiceOr400(req, res)
  if (!cj) return
  const params = req.validatedQuery as AdminCjCatalogParamsType
  try {
    const result = await (await cj.getClient()).searchProducts({
      keyword: params.q,
      page: params.page,
      size: params.size,
      countryCode: params.country?.toUpperCase(),
    })
    res.json({
      products: result.products.map(toCatalogItem),
      page: result.pageNumber,
      total: result.totalRecords,
      total_pages: result.totalPages,
    })
  } catch (error) {
    if (!sendCjError(res, error)) throw error
  }
}
