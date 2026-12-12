import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUNDLE_MODULE } from "../../../modules/bundle"
import type BundleModuleService from "../../../modules/bundle/service"
import { createBundleWorkflow } from "../../../workflows/bundle"
import { ADMIN_BUNDLE_FIELDS, presentBundle, retrieveAdminBundle } from "./helpers"
import type { AdminListBundlesParamsType, AdminUpsertBundleType } from "./validators"

/** GET /admin/bundles?q=&product_id=&limit=&offset= — lista (filtro per prodotto: bundle che lo contengono). */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const { q, product_id, limit, offset } = req.validatedQuery as unknown as AdminListBundlesParamsType
  const filters: Record<string, unknown> = {}
  if (q) filters.title = { $ilike: `%${q}%` }
  if (product_id) {
    const items = await req.scope
      .resolve<BundleModuleService>(BUNDLE_MODULE)
      .listBundleItems({ product_id }, { select: ["id", "bundle_id"], take: 1000 })
    const ids = [...new Set(items.map((i) => (i as unknown as { bundle_id: string }).bundle_id))]
    if (!ids.length) return res.json({ bundles: [], count: 0, limit, offset })
    filters.id = ids
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data, metadata } = await query.graph({
    entity: "bundle",
    fields: ADMIN_BUNDLE_FIELDS,
    filters,
    pagination: { skip: offset, take: limit, order: { created_at: "DESC" } },
  })
  res.json({
    bundles: (data as unknown as Parameters<typeof presentBundle>[0][]).map(presentBundle),
    count: metadata?.count ?? data.length,
    limit,
    offset,
  })
}

/** POST /admin/bundles — crea un bundle. */
export const POST = async (req: AuthenticatedMedusaRequest<AdminUpsertBundleType>, res: MedusaResponse) => {
  const { result } = await createBundleWorkflow(req.scope).run({ input: req.validatedBody })
  res.status(201).json({ bundle: await retrieveAdminBundle(req.scope, result.id) })
}
