import { getCountryCode } from "@/lib/i18n/server"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { getStorePolicies } from "@/lib/data/store-policies"
import { PoliciesUnavailable, PolicyPage } from "@/modules/policies/templates"

// Dinamica: dipende da negozio (host), lingua e paese della richiesta.
// Testo legale in bozza: da far rivedere a un avvocato prima dell'apertura.

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "pages.returns" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function ReturnsPage({ params }: Props) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "pages.returns" })
  const countryCode = await getCountryCode()
  const { current } = await getStorePolicies(countryCode)

  return (
    <PolicyPage title={t("title")}>
      {current ? (
        <>
          <p>{t("window", { days: current.returnWindowDays })}</p>
          <p>{current.freeReturns ? t("free") : t("paid")}</p>
        </>
      ) : (
        <PoliciesUnavailable />
      )}
    </PolicyPage>
  )
}
