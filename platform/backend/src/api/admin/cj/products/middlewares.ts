import { validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework"
import { MiddlewareRoute } from "@medusajs/medusa"
import {
  AdminCjCatalogOriginsParams,
  AdminCjCatalogParams,
  AdminCjImportProduct,
  AdminCjProductsParams,
  AdminCjSyncInventory,
} from "./validators"

/** Rotte Admin per catalogo e importazione CJ (validazione zod). */
export const adminCjProductsMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/admin/cj/catalog",
    middlewares: [validateAndTransformQuery(AdminCjCatalogParams, {})],
  },
  {
    method: ["GET"],
    matcher: "/admin/cj/catalog/origins",
    middlewares: [validateAndTransformQuery(AdminCjCatalogOriginsParams, {})],
  },
  {
    method: ["GET"],
    matcher: "/admin/cj/products",
    middlewares: [validateAndTransformQuery(AdminCjProductsParams, {})],
  },
  {
    method: ["POST"],
    matcher: "/admin/cj/products/import",
    middlewares: [validateAndTransformBody(AdminCjImportProduct)],
  },
  {
    method: ["POST"],
    matcher: "/admin/cj/products/sync-inventory",
    middlewares: [validateAndTransformBody(AdminCjSyncInventory)],
  },
]
