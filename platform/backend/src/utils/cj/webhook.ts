import { createHmac, timingSafeEqual } from "node:crypto"

/**
 * Webhook CJ: firma = Base64(HmacSHA256(chiave = openId dell'account, messaggio = corpo JSON grezzo)),
 * nell'header "sign". Va verificata sul corpo esattamente come ricevuto.
 */
export const cjWebhookSignature = (rawBody: string | Buffer, openId: string): string =>
  createHmac("sha256", openId).update(rawBody).digest("base64")

export const verifyCjWebhook = (rawBody: string | Buffer, signature: string | undefined | null, openId: string): boolean => {
  if (!signature || !openId) return false
  const expected = Buffer.from(cjWebhookSignature(rawBody, openId))
  const received = Buffer.from(signature.trim())
  return expected.length === received.length && timingSafeEqual(expected, received)
}

export type CjWebhookMessage = {
  messageId: string
  type: string
  messageType: string
  params: Record<string, unknown>
}

/** Legge la busta del webhook; null se non è un messaggio CJ valido. */
export const parseCjWebhook = (body: unknown): CjWebhookMessage | null => {
  if (!body || typeof body !== "object") return null
  const b = body as Record<string, unknown>
  if (typeof b.messageId !== "string" || typeof b.type !== "string") return null
  return {
    messageId: b.messageId,
    type: b.type.toUpperCase(),
    messageType: String(b.messageType ?? "").toUpperCase(),
    params: (b.params && typeof b.params === "object" ? b.params : {}) as Record<string, unknown>,
  }
}
