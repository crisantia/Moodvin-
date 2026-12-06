import { retrieveCustomer } from "@/lib/data/customer"
import { requiresLoginToCheckout } from "@/lib/checkout/access"
import { getStoreContext } from "@/lib/stores/context"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { Heading, Text } from "@medusajs/ui"
import CheckoutTotals from "@/modules/checkout/components/checkout-totals"
import Help from "@/modules/order/components/help"
import Items from "@/modules/order/components/items"
import OrderDetails from "@/modules/order/components/order-details"
import PaymentDetails from "@/modules/order/components/payment-details"
import ShippingDetails from "@/modules/order/components/shipping-details"
import { B2BOrder } from "@/types/global"
import { getTranslations } from "next-intl/server"

type OrderCompletedTemplateProps = {
  order: B2BOrder
}

export default async function OrderCompletedTemplate({
  order,
}: OrderCompletedTemplateProps) {
  const t = await getTranslations("order.completed")
  // Acquisto come ospite (negozio privati): proponiamo l'account dopo, non prima.
  const [customer, store] = await Promise.all([retrieveCustomer(), getStoreContext()])
  const isGuest = !customer && !requiresLoginToCheckout(store.id)

  return (
    <div className="py-6 min-h-[calc(100vh-64px)]">
      <div className="content-container flex flex-col justify-center items-center gap-y-10 max-w-4xl h-full w-full">
        <div
          className="flex flex-col gap-4 max-w-4xl h-full bg-white w-full py-10"
          data-testid="order-complete-container"
        >
          <Heading
            level="h1"
            className="flex flex-col gap-y-3 text-ui-fg-base text-3xl mb-4"
          >
            <span>{t("thanks")}</span>
            <span>{t("placed")}</span>
          </Heading>
          <OrderDetails order={order} />
          {isGuest && (
            <div
              className="flex flex-col gap-3 rounded-lg bg-neutral-100 p-4 xsmall:flex-row xsmall:items-center xsmall:justify-between"
              data-testid="guest-create-account"
            >
              <div>
                <Text className="font-medium text-ui-fg-base">{t("createAccount.title")}</Text>
                <Text className="text-sm text-ui-fg-subtle">{t("createAccount.body")}</Text>
              </div>
              <LocalizedClientLink
                href="/account?view=register"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-ui-fg-base px-5 text-sm font-medium text-white hover:bg-neutral-800"
              >
                {t("createAccount.cta")}
              </LocalizedClientLink>
            </div>
          )}
          <Heading level="h2" className="flex flex-row text-3xl-regular">
            {t("summary")}
          </Heading>
          <Items items={order.items} order={order} />
          <CheckoutTotals cartOrOrder={order} />
          <ShippingDetails order={order} />
          <PaymentDetails order={order} />
          <Help />
        </div>
      </div>
    </div>
  )
}
