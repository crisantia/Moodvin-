"use client"

import { useSession } from "@/lib/context/session-context"
import AccountButton from "@/modules/account/components/account-button"
import CartButton from "@/modules/cart/components/cart-button"
import { RequestQuoteConfirmation } from "@/modules/quotes/components/request-quote-confirmation"
import { RequestQuotePrompt } from "@/modules/quotes/components/request-quote-prompt"
import { useTranslations } from "next-intl"
import type { ReactElement } from "react"
import { cx, navTextStyles } from "@/modules/common/components/ui/styles"

/**
 * Richiesta di preventivo (B2B): con cliente e carrello pieno chiede conferma e
 * crea il preventivo, altrimenti spiega i passaggi. Usato da header e menu mobile.
 */
export function QuoteRequestTrigger({ children }: { children: ReactElement }) {
  const { customer, cart } = useSession()
  return customer && cart?.items && cart.items.length > 0 ? (
    <RequestQuoteConfirmation>{children}</RequestQuoteConfirmation>
  ) : (
    <RequestQuotePrompt>{children}</RequestQuotePrompt>
  )
}

export default function NavSessionActions() {
  const { customer } = useSession()
  const t = useTranslations("nav")

  return (
    <>
      {/* Preventivo: solo desktop; sul telefono sta nel menu. */}
      <QuoteRequestTrigger>
        <button
          type="button"
          className={cx(navTextStyles, "hidden small:inline-flex")}
          data-testid="nav-quote-button"
        >
          {t("quote")}
        </button>
      </QuoteRequestTrigger>

      <AccountButton customer={customer} />

      <CartButton />
    </>
  )
}
