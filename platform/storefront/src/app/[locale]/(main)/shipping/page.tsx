import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { getCountryCode } from "@/lib/i18n/server"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { getStorePolicies } from "@/lib/data/store-policies"
import {
  PoliciesUnavailable,
  PolicyPage,
  ShippingSummary,
} from "@/modules/policies/templates"

// Dinamica: dipende da negozio (host), lingua e paese della richiesta.

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "pages.shipping" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

/** Nome del paese nella lingua della pagina (es. "Germania", "Allemagne"). */
const countryName = (countryCode: string, locale: string) => {
  try {
    return (
      new Intl.DisplayNames([LOCALE_TAGS[locale as Locale] ?? locale], { type: "region" }).of(
        countryCode.toUpperCase()
      ) ?? countryCode.toUpperCase()
    )
  } catch {
    return countryCode.toUpperCase()
  }
}

export default async function ShippingPage({ params }: Props) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "pages.shipping" })
  const countryCode = await getCountryCode()
  const { current, currencyCode } = await getStorePolicies(countryCode)

  return (
    <PolicyPage title={t("title")}>
      {current ? (
        <>
          <p>{t("intro", { country: countryName(countryCode, locale) })}</p>
          <ShippingSummary policies={current} currencyCode={currencyCode} />
          <p className="text-ui-fg-subtle">{t("note")}</p>
        </>
      ) : (
        <PoliciesUnavailable />
      )}
    </PolicyPage>
  )
}
