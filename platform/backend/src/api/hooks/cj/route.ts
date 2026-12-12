import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"
import { parseCjWebhook, verifyCjWebhook } from "../../../utils/cj/webhook"

export const CJ_WEBHOOK_EVENT = "cj.webhook.received"

/**
 * Webhook di CJdropshipping (URL da registrare su CJ: https://<api>/hooks/cj).
 * CJ vuole una risposta 200 entro 3 secondi e non ripete gli invii falliti:
 * qui si verifica la firma, si salva l'evento una volta sola (message_id univoco)
 * e lo si elabora in background con il subscriber cj-webhook.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const cj = req.scope.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  if (!(await cj.isConfigured())) {
    res.status(400).json({ message: "CJdropshipping non configurato" })
    return
  }

  const rawBody = (req as MedusaRequest & { rawBody?: Buffer }).rawBody
  const signature = req.headers["sign"]
  let openId: string | null = null
  try {
    openId = await (await cj.getClient()).getOpenId()
  } catch {
    res.status(503).json({ message: "Impossibile verificare il webhook in questo momento" })
    return
  }
  if (!rawBody || !openId || !verifyCjWebhook(rawBody, Array.isArray(signature) ? signature[0] : signature, openId)) {
    res.status(401).json({ message: "Firma del webhook non valida" })
    return
  }

  const message = parseCjWebhook(req.body)
  if (!message) {
    res.status(400).json({ message: "Messaggio CJ non valido" })
    return
  }

  const [already] = await cj.listCjWebhookEvents({ message_id: message.messageId }, { take: 1 })
  if (already) {
    res.status(200).json({ ok: true, duplicate: true })
    return
  }

  let eventId: string
  try {
    const created = await cj.createCjWebhookEvents({
      message_id: message.messageId,
      type: message.type,
      message_type: message.messageType,
      payload: req.body as Record<string, unknown>,
    })
    eventId = created.id
  } catch {
    // Stesso messaggio arrivato in parallelo: il vincolo univoco l'ha già registrato.
    res.status(200).json({ ok: true, duplicate: true })
    return
  }

  await req.scope.resolve(Modules.EVENT_BUS).emit({ name: CJ_WEBHOOK_EVENT, data: { id: eventId } })
  res.status(200).json({ ok: true })
}
