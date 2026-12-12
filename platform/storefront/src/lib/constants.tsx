import Bancontact from "@/modules/common/icons/bancontact"
import FilePlus from "@/modules/common/icons/file-plus"
import Ideal from "@/modules/common/icons/ideal"
import PayPal from "@/modules/common/icons/paypal"
import { type PaymentMethodKey, paymentMethodKey } from "@/lib/payments/methods"
import { CreditCard } from "@medusajs/icons"
import React from "react"

// Riconoscimento dei provider: logica pura in lib/payments/methods.ts (testata).
export {
  getMedusaPaymentsAccount,
} from "@/lib/payments/stripe-account"
export {
  isAdyen,
  isCardPayment,
  isManual,
  isMedusaPayments,
  isPaypal,
  isStripeLike,
} from "@/lib/payments/methods"

const PAYMENT_ICONS: Record<PaymentMethodKey, React.JSX.Element> = {
  card: <CreditCard />,
  cardOrWallet: <CreditCard />,
  ideal: <Ideal />,
  bancontact: <Bancontact />,
  paypal: <PayPal />,
  invoice: <FilePlus />,
}

/**
 * Metodo di pagamento di un provider: chiave del nome tradotto
 * (common.paymentMethods.<key>, vedi usePaymentMethodTitle) e icona.
 * undefined per un provider sconosciuto: chi lo mostra usa l'id.
 */
export const getPaymentInfo = (providerId?: string) => {
  const key = paymentMethodKey(providerId)
  return key ? { key, icon: PAYMENT_ICONS[key] } : undefined
}

export const currencySymbolMap: Record<string, string> = {
  usd: "$",
  eur: "€",
  gbp: "£",
  cad: "C$",
  aud: "A$",
  jpy: "¥",
  cny: "¥",
  chf: "CHF",
  hkd: "HK$",
  nzd: "NZ$",
  sek: "kr",
  krw: "₩",
  sgd: "S$",
  nok: "kr",
  mxn: "$",
  inr: "₹",
  rub: "₽",
  zar: "R",
  try: "₺",
  brl: "R$",
  twd: "NT$",
  dkk: "kr",
  pln: "zł",
  thb: "฿",
  idr: "Rp",
  huf: "Ft",
  czk: "Kč",
  ils: "₪",
  clp: "$",
  php: "₱",
  aed: "د.إ",
  cop: "$",
  sar: "﷼",
  myr: "RM",
  ron: "lei",
  vnd: "₫",
  egp: "£",
  pkr: "₨",
  ngn: "₦",
  bdt: "৳",
  uah: "₴",
  kes: "KSh",
  ars: "$",
  qar: "﷼",
  kwd: "د.ك",
  omr: "﷼",
  bhd: "ب.د",
  lkr: "₨",
  mmk: "K",
  uzs: "лв",
}
