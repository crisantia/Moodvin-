import { validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework"
import { MiddlewareRoute } from "@medusajs/medusa"
import {
  AdminCjApplyRule,
  AdminCjCreateCategoryRule,
  AdminCjSyncB2b,
  AdminCjUpdateCategoryRule,
  AdminCjPricingSettings,
  AdminCjPricingVariantsParams,
  AdminCjRefreshShipping,
  AdminCjUpdatePrices,
} from "./validators"

/** Rotte Admin "Prezzi e margini" (validazione zod). */
export const adminCjPricingMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/admin/cj/pricing/settings", middlewares: [validateAndTransformBody(AdminCjPricingSettings)] },
  {
    method: ["GET"],
    matcher: "/admin/cj/pricing/variants",
    middlewares: [validateAndTransformQuery(AdminCjPricingVariantsParams, {})],
  },
  { method: ["POST"], matcher: "/admin/cj/pricing/prices", middlewares: [validateAndTransformBody(AdminCjUpdatePrices)] },
  { method: ["POST"], matcher: "/admin/cj/pricing/apply-rule", middlewares: [validateAndTransformBody(AdminCjApplyRule)] },
  { method: ["POST"], matcher: "/admin/cj/pricing/shipping", middlewares: [validateAndTransformBody(AdminCjRefreshShipping)] },
  { method: ["POST"], matcher: "/admin/cj/pricing/b2b/sync", middlewares: [validateAndTransformBody(AdminCjSyncB2b)] },
  {
    method: ["POST"],
    matcher: "/admin/cj/pricing/category-rules",
    middlewares: [validateAndTransformBody(AdminCjCreateCategoryRule)],
  },
  {
    method: ["POST"],
    matcher: "/admin/cj/pricing/category-rules/:id",
    middlewares: [validateAndTransformBody(AdminCjUpdateCategoryRule)],
  },
]
