import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { AdminGetCjOrdersParamsType } from "./validators"

/** GET /admin/cj/orders: ordini inviati a CJ, i più recenti per primi. */
export const GET = async (req: AuthenticatedMedusaRequest<unknown, AdminGetCjOrdersParamsType>, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { fields, pagination } = req.queryConfig

  const { data: cj_orders, metadata } = await query.graph({
    entity: "cj_order",
    fields,
    // Filtri ammessi: stato e ordine (validati da zod).
    filters: {
      ...(req.filterableFields.status ? { status: req.filterableFields.status } : {}),
      ...(req.filterableFields.order_number ? { order_number: req.filterableFields.order_number } : {}),
    },
    pagination: { ...pagination, order: { created_at: "DESC" } },
  })

  res.json({ cj_orders, count: metadata!.count, offset: metadata!.skip, limit: metadata!.take })
}
