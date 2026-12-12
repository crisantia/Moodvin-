import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cjServiceOr400, sendCjError } from "../../products/helpers"

/**
 * POST /admin/cj/settings/test-connection — verifica la chiave API salvata (Admin o .env).
 * Usa solo il token di accesso, come cj-check-connection: nessun punto di quota,
 * nessun ordine. Se il token salvato per questa chiave è ancora valido si riusa
 * (CJ limita le richieste di token nuovi): renewed dice se CJ ne ha appena emesso uno.
 */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const cj = await cjServiceOr400(req, res)
  if (!cj) return

  const { values, sources } = await cj.getSettings({ fresh: true })
  try {
    const check = await (await cj.getClient()).checkCredentials()
    res.json({
      ok: true,
      key_source: sources.api_key,
      sandbox: values.sandbox,
      auto_pay: values.auto_pay,
      qps: values.qps,
      account: { open_id_present: !!check.openId },
      token: {
        renewed: check.renewed,
        expires_at: check.accessTokenExpiresAt ? check.accessTokenExpiresAt.toISOString() : null,
      },
      // La verifica col token non restituisce la quota: si vede nella dashboard CJ.
      quota: null,
    })
  } catch (error) {
    if (sendCjError(res, error)) return
    throw error
  }
}
