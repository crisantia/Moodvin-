"use client"

import { useCart } from "@/lib/context/cart-context"
import TotalsBreakdown from "@/modules/common/components/totals-breakdown"
import React from "react"

/** Totali nella pagina carrello. */
const CartTotals: React.FC = () => {
  const { isUpdatingCart, cart } = useCart()
  if (!cart) return null
  return <TotalsBreakdown totals={cart} currencyCode={cart.currency_code} loading={isUpdatingCart} />
}

export default CartTotals
