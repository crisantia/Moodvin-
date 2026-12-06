import { Badge } from "@medusajs/ui"
import { useTranslations } from "next-intl"

const PaymentTest = ({ className }: { className?: string }) => {
  const t = useTranslations("checkout.payment")

  return (
    <Badge color="orange" className={className}>
      <span className="font-semibold">{t("testAttention")}</span>{" "}
      {t("testOnly")}
    </Badge>
  )
}

export default PaymentTest
