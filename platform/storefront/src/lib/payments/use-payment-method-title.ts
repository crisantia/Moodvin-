import { useTranslations } from "next-intl"
import { paymentMethodKey } from "./methods"

/**
 * Nome tradotto del metodo di pagamento di un provider (common.paymentMethods).
 * Provider sconosciuto: l'id stesso, così resta riconoscibile.
 * Funziona nei componenti client e nei componenti server non asincroni.
 */
export const usePaymentMethodTitle = () => {
  const t = useTranslations("common.paymentMethods")
  return (providerId?: string) => {
    const key = paymentMethodKey(providerId)
    return key ? t(key) : providerId ?? ""
  }
}
