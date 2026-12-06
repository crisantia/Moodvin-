import { HttpTypes } from "@medusajs/types"
import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { Heading, Text } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
}

const OrderDetails = ({ order }: OrderDetailsProps) => {
  const t = useTranslations("order.details")
  const locale = useLocale() as Locale
  const createdAt = new Date(order.created_at)

  return (
    <>
      <Heading level="h3" className="mb-2">
        {t("title")}
      </Heading>

      <div className="text-sm text-ui-fg-subtle overflow-auto">
        <div className="flex justify-between">
          <Text>{t("number")}</Text>
          <Text>#{order.display_id}</Text>
        </div>

        <div className="flex justify-between mb-2">
          <Text>{t("date")}</Text>
          <Text>{createdAt.toLocaleDateString(LOCALE_TAGS[locale])}</Text>
        </div>

        <Text>
          {t.rich("emailSent", {
            email: order.email ?? "",
            b: (chunks) => <span className="font-semibold">{chunks}</span>,
          })}
        </Text>
      </div>
    </>
  )
}

export default OrderDetails
