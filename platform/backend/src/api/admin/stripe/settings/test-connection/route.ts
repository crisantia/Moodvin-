import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { APP_CONFIG_MODULE, type AppConfigModuleService } from "../../../../../modules/app-config"
import { checkStripeAccount, createStripeCheckClient, describeStripeError } from "../../../../../utils/stripe/client"
import { stripeSettingsFromEnv } from "../../../../../utils/stripe/settings"
import { loadStripeSettings } from "../../../../../utils/stripe/settings-source"
import type { AdminTestStripeConnectionType } from "../validators"

/**
 * POST /admin/stripe/settings/test-connection — verifica una chiave segreta con
 * chiamate di sola lettura (account, o saldo per le chiavi con restrizioni).
 * Con "secret_key" nel corpo prova quella (prima di salvarla, nulla viene scritto);
 * altrimenti quella effettiva (Admin o .env). Non restituisce mai la chiave.
 */
export const POST = async (req: AuthenticatedMedusaRequest<AdminTestStripeConnectionType>, res: MedusaResponse) => {
  let secretKey = req.validatedBody?.secret_key
  let keySource: "request" | "admin" | "env" = "request"
  if (!secretKey) {
    const appConfig = req.scope.resolve<AppConfigModuleService>(APP_CONFIG_MODULE)
    const { values, sources } = await loadStripeSettings(appConfig, stripeSettingsFromEnv(process.env))
    if (!values.secret_key) {
      res.status(400).json({ type: "not_configured", message: "Nessuna chiave segreta Stripe da verificare: inseriscine una." })
      return
    }
    secretKey = values.secret_key
    keySource = sources.secret_key === "admin" ? "admin" : "env"
  }

  try {
    const check = await checkStripeAccount(createStripeCheckClient(secretKey), secretKey)
    res.json({ ...check, key_source: keySource })
  } catch (error) {
    const failure = describeStripeError(error)
    res.status(failure.status).json({ type: failure.type, code: failure.code, message: failure.message })
  }
}
