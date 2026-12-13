import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { stripeSettingsFromEnv } from "../../../../utils/stripe/settings"
import { updateStripeSettingsWorkflow } from "../../../../workflows/stripe/workflows/update-stripe-settings"
import { loadStripeSettingsResponse } from "./helpers"
import type { AdminUpdateStripeSettingsType } from "./validators"

/** GET /admin/stripe/settings — impostazioni effettive (segreti mascherati), fonte di ogni campo, webhook, storico. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.json(await loadStripeSettingsResponse(req))
}

/**
 * POST /admin/stripe/settings — salva i campi indicati e ripristina quelli in
 * "reset", tutto o niente (workflow update-stripe-settings). Valgono subito,
 * senza riavviare Medusa. Risponde con le impostazioni aggiornate.
 */
export const POST = async (req: AuthenticatedMedusaRequest<AdminUpdateStripeSettingsType>, res: MedusaResponse) => {
  const { result } = await updateStripeSettingsWorkflow(req.scope).run({
    input: {
      update: req.validatedBody,
      env: stripeSettingsFromEnv(process.env),
      actor_id: req.auth_context?.actor_id ?? null,
    },
  })
  res.json({ ...(await loadStripeSettingsResponse(req)), changed: result.changed })
}
