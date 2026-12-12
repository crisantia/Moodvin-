import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { updateCjSettingsWorkflow } from "../../../../workflows/cj/workflows/update-cj-settings"
import { loadCjSettingsResponse } from "./helpers"
import type { AdminUpdateCjSettingsType } from "./validators"

/** GET /admin/cj/settings — impostazioni CJ effettive con la fonte di ogni campo (Admin, .env, predefinito). */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.json(await loadCjSettingsResponse(req.scope))
}

/**
 * POST /admin/cj/settings — salva i campi indicati e ripristina quelli in "reset".
 * Valgono subito, senza riavviare Medusa. Risponde con le impostazioni aggiornate.
 */
export const POST = async (req: AuthenticatedMedusaRequest<AdminUpdateCjSettingsType>, res: MedusaResponse) => {
  const { result } = await updateCjSettingsWorkflow(req.scope).run({
    input: { update: req.validatedBody, actor_id: req.auth_context?.actor_id ?? null },
  })
  res.json({ ...(await loadCjSettingsResponse(req.scope)), changed: result.changed })
}
