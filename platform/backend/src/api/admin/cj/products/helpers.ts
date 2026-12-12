import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { CJ_DROPSHIPPING_MODULE } from "../../../../modules/cj-dropshipping"
import { CjApiError } from "../../../../modules/cj-dropshipping/lib/errors"
import type CjDropshippingModuleService from "../../../../modules/cj-dropshipping/service"

export const CJ_NOT_CONFIGURED_MESSAGE =
  "CJdropshipping non è configurato: inserisci la chiave API in CJdropshipping → Impostazioni CJ (oppure CJ_API_KEY nel .env del backend)."

/** Servizio CJ, oppure risposta 400 se l'integrazione non è configurata. */
export const cjServiceOr400 = async (req: MedusaRequest, res: MedusaResponse): Promise<CjDropshippingModuleService | null> => {
  const cj = req.scope.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  if (!(await cj.isConfigured())) {
    res.status(400).json({ type: "not_configured", message: CJ_NOT_CONFIGURED_MESSAGE })
    return null
  }
  return cj
}

/** Errori CJ come risposte HTTP leggibili (gli altri errori li gestisce Medusa). */
export const sendCjError = (res: MedusaResponse, error: unknown): boolean => {
  if (!(error instanceof CjApiError)) return false
  const status = error.isQuotaExhausted || error.httpStatus === 429 ? 429 : error.isAuth ? 502 : 502
  res.status(status).json({
    type: "cj_error",
    code: error.code,
    message: error.isAuth
      ? "CJ ha rifiutato le credenziali: controlla la chiave API in Impostazioni CJ (o CJ_API_KEY)."
      : error.isQuotaExhausted
        ? "Quota giornaliera di CJ esaurita: riprova domani."
        : `Errore da CJ: ${error.message}`,
  })
  return true
}
