import { validateAndTransformBody } from "@medusajs/framework"
import { MiddlewareRoute } from "@medusajs/medusa"
import { AdminUpdateCjSettings } from "./validators"

/** Rotte Admin "Impostazioni CJ" (validazione zod). */
export const adminCjSettingsMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/admin/cj/settings", middlewares: [validateAndTransformBody(AdminUpdateCjSettings)] },
]
