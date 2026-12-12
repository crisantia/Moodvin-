import { validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework"
import { MiddlewareRoute } from "@medusajs/medusa"
import { adminCjOrdersQueryConfig } from "./query-config"
import { AdminGetCjOrdersParams, AdminSyncCjOrders } from "./validators"

/** Rotte Admin per gli ordini inviati a CJ (validazione zod). */
export const adminCjOrdersMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/admin/cj/orders",
    middlewares: [validateAndTransformQuery(AdminGetCjOrdersParams, adminCjOrdersQueryConfig.list)],
  },
  {
    method: ["POST"],
    matcher: "/admin/cj/orders/sync",
    middlewares: [validateAndTransformBody(AdminSyncCjOrders)],
  },
]
