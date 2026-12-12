import { getPaymentInfo, isManual } from "@/lib/constants"
import { configuredPaymentBadges, resolvePaymentBadges } from "@/lib/payments/methods"
import { usePaymentMethodTitle } from "@/lib/payments/use-payment-method-title"
import PaymentTest from "@/modules/checkout/components/payment-test"
import Divider from "@/modules/common/components/divider"
import PaymentBadges from "@/modules/common/components/payment-badges"
import Radio from "@/modules/common/components/radio"
import { RadioGroup } from "@headlessui/react"
import { Text, clx } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import React from "react"

type PaymentContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  disabled?: boolean
}

const PaymentContainer: React.FC<PaymentContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
}) => {
  const isDevelopment = process.env.NODE_ENV === "development"
  const paymentInfo = getPaymentInfo(paymentProviderId)
  const paymentTitle = usePaymentMethodTitle()
  const tCommon = useTranslations("common")
  // Carta/Stripe: al posto dell'icona generica, i loghi dei metodi accettati.
  const badges = resolvePaymentBadges([paymentProviderId], configuredPaymentBadges())

  return (
    <>
      <RadioGroup.Option
        key={paymentProviderId}
        value={paymentProviderId}
        disabled={disabled}
        className={clx(
          "flex flex-col gap-y-2 text-small-regular cursor-pointer py-2",
          {
            "border-ui-border-interactive":
              selectedPaymentOptionId === paymentProviderId,
          }
        )}
      >
        <div className="flex items-center justify-between ">
          <div className="flex min-w-0 items-center gap-x-4">
            <Radio checked={selectedPaymentOptionId === paymentProviderId} />
            <div className="flex min-w-0 flex-col gap-1.5">
              <Text className="text-base-regular">
                {paymentTitle(paymentProviderId)}
              </Text>
              <PaymentBadges
                badges={badges}
                label={tCommon("paymentBadges.accepted")}
              />
            </div>
            {isManual(paymentProviderId) && isDevelopment && (
              <PaymentTest className="hidden small:block" />
            )}
          </div>
          {badges.length === 0 && (
            <span className="justify-self-end text-ui-fg-base">
              {paymentInfo?.icon}
            </span>
          )}
        </div>
        {isManual(paymentProviderId) && isDevelopment && (
          <PaymentTest className="small:hidden text-[10px]" />
        )}
      </RadioGroup.Option>
      <Divider />
    </>
  )
}

export default PaymentContainer
