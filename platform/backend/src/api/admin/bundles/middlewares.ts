import { validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/medusa"
import { AdminBundleFloorCheck, AdminListBundlesParams, AdminUpdateBundle, AdminUpsertBundle } from "./validators"

export const adminBundlesMiddlewares: MiddlewareRoute[] = [
  { method: ["GET"], matcher: "/admin/bundles", middlewares: [validateAndTransformQuery(AdminListBundlesParams, {})] },
  { method: ["POST"], matcher: "/admin/bundles", middlewares: [validateAndTransformBody(AdminUpsertBundle)] },
  { method: ["POST"], matcher: "/admin/bundles/check", middlewares: [validateAndTransformBody(AdminBundleFloorCheck)] },
  { method: ["POST"], matcher: "/admin/bundles/:id", middlewares: [validateAndTransformBody(AdminUpdateBundle)] },
]
