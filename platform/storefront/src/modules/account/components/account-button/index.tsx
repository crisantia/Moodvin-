import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { UserIcon } from "@/modules/common/icons/line-icons"
import { B2BCustomer } from "@/types/global"
import { useTranslations } from "next-intl"
import { iconButtonStyles } from "@/modules/common/components/ui/styles"

/** Icona account nell'header: "Accedi" o "Ciao {nome}" come nome accessibile. */
export default function AccountButton({
  customer,
}: {
  customer: B2BCustomer | null
}) {
  const t = useTranslations("account")
  const label = customer ? t("nav.hello", { name: customer.first_name ?? "" }) : t("nav.login")

  return (
    <LocalizedClientLink
      href="/account"
      aria-label={label}
      title={label}
      className={iconButtonStyles}
      data-testid="nav-account-link"
    >
      <UserIcon />
    </LocalizedClientLink>
  )
}
