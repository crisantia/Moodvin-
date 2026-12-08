import { validateAndTransformBody } from "@medusajs/framework"
import { MiddlewareRoute } from "@medusajs/medusa"
import { AdminUpdateStoreSettings } from "./validators"

/** Rotte Admin "Impostazioni negozio" (validazione zod). */
export const adminStoreSettingsMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/admin/store-settings", middlewares: [validateAndTransformBody(AdminUpdateStoreSettings)] },
]
