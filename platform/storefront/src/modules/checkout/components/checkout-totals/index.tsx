"use client"

import TotalsBreakdown from "@/modules/common/components/totals-breakdown"
import { B2BCart, B2BOrder } from "@/types"
import React from "react"

/** Totali nel riepilogo del checkout e nella conferma d'ordine. */
const CheckoutTotals: React.FC<{ cartOrOrder: B2BCart | B2BOrder }> = ({ cartOrOrder }) => {
  if (!cartOrOrder) return null
  return <TotalsBreakdown totals={cartOrOrder} currencyCode={cartOrOrder.currency_code} />
}

export default CheckoutTotals
