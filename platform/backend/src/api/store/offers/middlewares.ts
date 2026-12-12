import { validateAndTransformQuery } from "@medusajs/framework/http"
import { MiddlewareRoute } from "@medusajs/medusa"
import { StoreOffersParams } from "./validators"

export const storeOffersMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/store/offers",
    middlewares: [validateAndTransformQuery(StoreOffersParams, {})],
  },
]
