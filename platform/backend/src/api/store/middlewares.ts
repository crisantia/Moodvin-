import { MiddlewareRoute } from "@medusajs/medusa";
import { storeApprovalsMiddlewares } from "./approvals/middlewares";
import { storeCartsMiddlewares } from "./carts/middlewares";
import { storeCompaniesMiddlewares } from "./companies/middlewares";
import { storeFreeShippingMiddlewares } from "./free-shipping/middlewares";
import { storeQuotesMiddlewares } from "./quotes/middlewares";
import { storeSearchMiddlewares } from "./search/middlewares";
import { storePriceHistoryMiddlewares } from "./price-history/middlewares";
import { storeOffersMiddlewares } from "./offers/middlewares";
import { storeBundlesMiddlewares } from "./bundles/middlewares";

export const storeMiddlewares: MiddlewareRoute[] = [
  ...storeCartsMiddlewares,
  ...storeCompaniesMiddlewares,
  ...storeQuotesMiddlewares,
  ...storeFreeShippingMiddlewares,
  ...storeApprovalsMiddlewares,
  ...storeSearchMiddlewares,
  ...storePriceHistoryMiddlewares,
  ...storeOffersMiddlewares,
  ...storeBundlesMiddlewares,
];
