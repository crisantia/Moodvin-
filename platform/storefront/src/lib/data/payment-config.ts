"use server"

import { getCacheOptions } from "@/lib/data/cookies"
import { parsePaymentConfig, type PaymentConfig, resolveStripePublishableKey } from "@/lib/payments/config"
import { getSdk } from "@/lib/stores/context"

/**
 * Configurazione pubblica dei pagamenti (Admin → Impostazioni → Stripe): chiave
 * pubblicabile, Stripe attivo o no, loghi. In cache con l'etichetta
 * "payment-config", svuotata dal backend quando l'Admin salva.
 * null se il backend non risponde: il negozio usa le variabili NEXT_PUBLIC_*.
 */
export const getPaymentConfig = async (): Promise<PaymentConfig | null> => {
  try {
    const raw = await (await getSdk()).client.fetch<unknown>("/store/payment-config", {
      method: "GET",
      next: { ...(await getCacheOptions("payment-config")) },
    })
    return parsePaymentConfig(raw)
  } catch {
    return null
  }
}

/** Chiave pubblicabile per Stripe.js letta a runtime (Admin), altrimenti NEXT_PUBLIC_STRIPE_KEY. */
export const getStripePublishableKey = async (): Promise<string | null> =>
  resolveStripePublishableKey(await getPaymentConfig(), process.env.NEXT_PUBLIC_STRIPE_KEY)
