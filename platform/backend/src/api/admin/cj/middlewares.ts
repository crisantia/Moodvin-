import { MiddlewareRoute } from "@medusajs/medusa";
import { adminCjOrdersMiddlewares } from "./orders/middlewares";
import { adminCjPricingMiddlewares } from "./pricing/middlewares";
import { adminCjProductsMiddlewares } from "./products/middlewares";

export const adminCjMiddlewares: MiddlewareRoute[] = [
  ...adminCjProductsMiddlewares,
  ...adminCjOrdersMiddlewares,
  ...adminCjPricingMiddlewares,
];
