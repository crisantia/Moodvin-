import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../modules/app-config"
import { publicPaymentConfig, stripeSettingsFromEnv } from "../../../utils/stripe/settings"
import { sharedStripeSettingsSource } from "../../../utils/stripe/settings-source"

/**
 * GET /store/payment-config — solo dati pubblici per lo storefront: chiave
 * pubblicabile Stripe (o null), Stripe attivo o no, loghi dei pagamenti.
 * Mai segreti. Uguale per tutti: lo storefront la tiene in cache con l'etichetta
 * "payment-config", svuotata quando l'Admin salva le impostazioni Stripe.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const appConfig = req.scope.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
  const { values } = await sharedStripeSettingsSource(appConfig, stripeSettingsFromEnv(process.env)).get()
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300")
  res.json(publicPaymentConfig(values))
}
