import { isMedusaPayments } from "./methods"

/**
 * Medusa Payments restituisce l'account Stripe che detiene il pagamento, con cui va
 * inizializzato Stripe.js. Non si ricava dall'id del provider: fuori produzione i
 * pagamenti passano da un account sandbox.
 */
export const getMedusaPaymentsAccount = (paymentSession?: {
  provider_id: string
  data?: Record<string, unknown>
}) => {
  const account = paymentSession?.data?.stripe_account
  return isMedusaPayments(paymentSession?.provider_id) && typeof account === "string" ? account : undefined
}
