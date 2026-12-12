"use client"

import { useCart } from "@/lib/context/cart-context"
import { checkoutEntry } from "@/lib/checkout/access"
import type { PaymentBadge } from "@/lib/payments/methods"
import { usePublicStore } from "@/lib/stores/public-store"
import { getCheckoutStep } from "@/lib/util/get-checkout-step"
import CartToCsvButton from "@/modules/cart/components/cart-to-csv-button"
import CartTotals from "@/modules/cart/components/cart-totals"
import PromotionCode from "@/modules/checkout/components/promotion-code"
import Button from "@/modules/common/components/button"
import Divider from "@/modules/common/components/divider"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import PaymentBadges from "@/modules/common/components/payment-badges"
import { RequestQuoteConfirmation } from "@/modules/quotes/components/request-quote-confirmation"
import { RequestQuotePrompt } from "@/modules/quotes/components/request-quote-prompt"
import { B2BCustomer } from "@/types"
import { ApprovalStatusType } from "@/types/approval"
import { ExclamationCircle, LockClosedSolid } from "@medusajs/icons"
import { Container } from "@medusajs/ui"
import { useTranslations } from "next-intl"

type SummaryProps = {
  customer: B2BCustomer | null
  spendLimitExceeded: boolean
  paymentBadges?: PaymentBadge[]
}

const Summary = ({ customer, spendLimitExceeded, paymentBadges = [] }: SummaryProps) => {
  const t = useTranslations("cart")
  const tCommon = useTranslations("common")
  const { handleEmptyCart, cart } = useCart()
  const store = usePublicStore()

  if (!cart) return null

  const checkoutStep = getCheckoutStep(cart)
  const checkoutPath = checkoutStep
    ? `/checkout?step=${checkoutStep}`
    : "/checkout"

  // Privati anche come ospiti, aziende solo con login (lib/checkout/access.ts).
  const entry = checkoutEntry({ storeId: store.id, loggedIn: !!customer, checkoutPath })
  const checkoutButtonLink = entry.href

  const isPendingApproval = cart?.approvals?.some(
    (approval) => approval?.status === ApprovalStatusType.PENDING
  )

  return (
    <Container className="flex flex-col gap-y-3">
      <CartTotals />
      <Divider />
      <PromotionCode cart={cart} />
      <Divider className="my-6" />
      {spendLimitExceeded && (
        <div className="flex items-center gap-x-2 bg-neutral-100 p-3 rounded-md shadow-borders-base">
          <ExclamationCircle className="text-orange-500 w-fit overflow-visible" />
          <p className="text-neutral-950 text-xs">
            {t("spendingLimit.note")}
          </p>
        </div>
      )}
      <LocalizedClientLink
        href={checkoutButtonLink}
        data-testid="checkout-button"
      >
        <Button
          className="w-full h-10 rounded-full shadow-none"
          disabled={spendLimitExceeded}
        >
          {entry.needsLogin
            ? t("loginToCheckout")
            : spendLimitExceeded
              ? t("spendingLimit.exceeded")
              : t("summary.checkout")}
        </Button>
      </LocalizedClientLink>
      {paymentBadges.length > 0 && (
        <div className="flex flex-col items-center gap-2" data-testid="cart-secure-payments">
          <span className="flex items-center gap-1 txt-compact-small text-ui-fg-subtle">
            <LockClosedSolid className="h-4 w-4" aria-hidden="true" />
            {tCommon("paymentBadges.secure")}
          </span>
          <PaymentBadges
            badges={paymentBadges}
            label={tCommon("paymentBadges.accepted")}
            className="justify-center"
          />
        </div>
      )}
      {!!customer && (
        <RequestQuoteConfirmation>
          <Button
            className="w-full h-10 rounded-full shadow-borders-base"
            variant="secondary"
            disabled={isPendingApproval}
          >
            {t("summary.requestQuote")}
          </Button>
        </RequestQuoteConfirmation>
      )}
      {!customer && (
        <RequestQuotePrompt>
          <Button
            className="w-full h-10 rounded-full shadow-borders-base"
            variant="secondary"
            disabled={isPendingApproval}
          >
            {t("summary.requestQuote")}
          </Button>
        </RequestQuotePrompt>
      )}
      <CartToCsvButton cart={cart} />
      <Button
        onClick={handleEmptyCart}
        className="w-full h-10 rounded-full shadow-borders-base"
        variant="secondary"
        disabled={isPendingApproval}
      >
        {t("summary.emptyCart")}
      </Button>
    </Container>
  )
}

export default Summary
