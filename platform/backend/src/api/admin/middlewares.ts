import { MiddlewareRoute } from "@medusajs/medusa";
import { adminCompaniesMiddlewares } from "./companies/middlewares";
import { adminQuotesMiddlewares } from "./quotes/middlewares";
import { adminApprovalsMiddlewares } from "./approvals/middlewares";
import { adminCjMiddlewares } from "./cj/middlewares";
import { adminStoreSettingsMiddlewares } from "./store-settings/middlewares";
import { adminBundlesMiddlewares } from "./bundles/middlewares";

export const adminMiddlewares: MiddlewareRoute[] = [
  ...adminCompaniesMiddlewares,
  ...adminQuotesMiddlewares,
  ...adminApprovalsMiddlewares,
  ...adminCjMiddlewares,
  ...adminStoreSettingsMiddlewares,
  ...adminBundlesMiddlewares,
];
