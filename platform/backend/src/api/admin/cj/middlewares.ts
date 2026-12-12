import { MiddlewareRoute } from "@medusajs/medusa";
import { adminCjMarginCheckMiddlewares } from "./margin-check/middlewares";
import { adminCjOrdersMiddlewares } from "./orders/middlewares";
import { adminCjPricingMiddlewares } from "./pricing/middlewares";
import { adminCjProductsMiddlewares } from "./products/middlewares";
import { adminCjSettingsMiddlewares } from "./settings/middlewares";

export const adminCjMiddlewares: MiddlewareRoute[] = [
  ...adminCjProductsMiddlewares,
  ...adminCjOrdersMiddlewares,
  ...adminCjPricingMiddlewares,
  ...adminCjMarginCheckMiddlewares,
  ...adminCjSettingsMiddlewares,
];
