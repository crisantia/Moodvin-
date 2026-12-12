import { authenticate, validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/medusa"
import { StoreAddBundleToCart, StoreListBundlesParams } from "./validators"

export const storeBundlesMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/store/bundles",
    middlewares: [
      // Cliente facoltativo: serve per i listini dei gruppi clienti (prezzi B2B).
      authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
      validateAndTransformQuery(StoreListBundlesParams, {}),
    ],
  },
  {
    method: ["POST"],
    matcher: "/store/carts/:id/bundles",
    middlewares: [validateAndTransformBody(StoreAddBundleToCart)],
  },
]
