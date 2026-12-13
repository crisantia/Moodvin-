import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import { CONFIGURABLE_STRIPE_SERVICES } from "./service"

/**
 * Provider di pagamento Stripe con chiavi dall'Admin (docs/adr/0007-stripe-configurabile-da-admin.md).
 * Sostituisce "@medusajs/medusa/payment-stripe" in medusa-config.ts con gli stessi
 * servizi e identificatori: id provider e URL del webhook non cambiano.
 */
export default ModuleProvider(Modules.PAYMENT, {
  services: CONFIGURABLE_STRIPE_SERVICES,
})

export * from "./service"
