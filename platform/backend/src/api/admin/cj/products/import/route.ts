import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { importCjProductWorkflow } from "../../../../../workflows/cj/workflows/import-cj-product"
import { cjServiceOr400, sendCjError } from "../helpers"
import type { AdminCjImportProductType } from "../validators"

/** POST /admin/cj/products/import { pid, status?, pricing? } — idempotente sul pid. */
export const POST = async (req: AuthenticatedMedusaRequest<AdminCjImportProductType>, res: MedusaResponse) => {
  if (!(await cjServiceOr400(req, res))) return
  try {
    const { result } = await importCjProductWorkflow(req.scope).run({ input: req.validatedBody })
    res.status(result.created ? 201 : 200).json(result)
  } catch (error) {
    if (!sendCjError(res, error)) throw error
  }
}
