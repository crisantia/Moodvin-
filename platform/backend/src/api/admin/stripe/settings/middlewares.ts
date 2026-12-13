import { authorize, validateAndTransformBody } from "@medusajs/framework"
import { MiddlewareRoute } from "@medusajs/medusa"
import { AdminTestStripeConnection, AdminUpdateStripeSettings } from "./validators"

/**
 * Rotte Admin "Impostazioni → Stripe". Cambiare le chiavi di pagamento può
 * dirottare gli incassi: con il modulo RBAC di Medusa (con licenza) servono i
 * permessi "store" (lettura / modifica); senza RBAC authorize non fa nulla e
 * basta essere utenti Admin (vedi docs/adr/0007-stripe-configurabile-da-admin.md).
 */
export const adminStripeSettingsMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/admin/stripe/settings",
    middlewares: [authorize({ resource: "store", operation: "read" })],
  },
  {
    method: ["POST"],
    matcher: "/admin/stripe/settings",
    middlewares: [authorize({ resource: "store", operation: "update" }), validateAndTransformBody(AdminUpdateStripeSettings)],
  },
  {
    method: ["POST"],
    matcher: "/admin/stripe/settings/test-connection",
    middlewares: [authorize({ resource: "store", operation: "update" }), validateAndTransformBody(AdminTestStripeConnection)],
  },
]
