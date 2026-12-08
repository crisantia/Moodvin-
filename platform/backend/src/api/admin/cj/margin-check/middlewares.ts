import { validateAndTransformQuery } from "@medusajs/framework"
import { MiddlewareRoute } from "@medusajs/medusa"
import { AdminCjMarginCheckParams } from "./validators"

/** Rotta Admin "Protezione del margine" (validazione zod). */
export const adminCjMarginCheckMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/admin/cj/margin-check",
    middlewares: [validateAndTransformQuery(AdminCjMarginCheckParams, {})],
  },
]
