import { validateAndTransformQuery } from "@medusajs/framework/http"
import { MiddlewareRoute } from "@medusajs/medusa"
import { StorePriceHistoryLowestParams } from "./validators"

export const storePriceHistoryMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/store/price-history/lowest",
    middlewares: [validateAndTransformQuery(StorePriceHistoryLowestParams, {})],
  },
]
