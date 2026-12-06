import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { convertToLocale } from "@/lib/util/money"
import { formatDayRange, StorePolicies } from "@/lib/util/store-policies"
import { useTranslations, useLocale } from "next-intl"

/**
 * Pagine informative (spedizioni, resi, privacy, condizioni, contatti).
 * Testi in messages/<lingua>/pages.json. I testi legali sono BOZZE: vanno
 * rivisti da un avvocato prima dell'apertura del negozio.
 */

export const formatShippingRate = (rate: number, currencyCode: string, freeLabel: string, locale?: string) =>
  rate === 0
    ? freeLabel
    : convertToLocale({ amount: rate, currency_code: currencyCode, locale })

export const PolicyPage = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <div className="content-container py-12 max-w-3xl" data-testid="policy-page">
    <h1 className="text-2xl-semi mb-8">{title}</h1>
    <div className="flex flex-col gap-6 text-base-regular text-ui-fg-base">
      {children}
    </div>
  </div>
)

export const PoliciesUnavailable = () => {
  const t = useTranslations("pages.policies")
  return <p className="text-ui-fg-subtle">{t("unavailable")}</p>
}

export const ShippingSummary = ({
  policies,
  currencyCode,
}: {
  policies: StorePolicies
  currencyCode: string
}) => {
  const t = useTranslations("pages.policies")
  const moneyLocale = LOCALE_TAGS[useLocale() as Locale]
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
      <dt className="text-ui-fg-subtle">{t("shippingRate")}</dt>
      <dd>{formatShippingRate(policies.shippingRate, currencyCode, t("free"), moneyLocale)}</dd>
      <dt className="text-ui-fg-subtle">{t("processingTime")}</dt>
      <dd>{t("businessDays", { range: formatDayRange(policies.handlingDays) })}</dd>
      <dt className="text-ui-fg-subtle">{t("deliveryTime")}</dt>
      <dd>{t("afterDispatch", { range: formatDayRange(policies.transitDays) })}</dd>
    </dl>
  )
}

export const PlaceholderNotice = () => {
  const t = useTranslations("pages.policies")
  return (
    <p className="text-ui-fg-subtle" data-testid="policy-placeholder">
      {t("placeholder")}
    </p>
  )
}
