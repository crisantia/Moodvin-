import { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { STORE_NAME } from "@/lib/util/site"
import { PlaceholderNotice, PolicyPage } from "@/modules/policies/templates"

// Dinamica: dipende da negozio (host), lingua e paese della richiesta.
// Testo legale in bozza: da far rivedere a un avvocato prima dell'apertura.

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "pages.privacy" })
  return { title: t("metaTitle"), description: t("metaDescription", { brand: STORE_NAME }) }
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "pages.privacy" })

  return (
    <PolicyPage title={t("title")}>
      <PlaceholderNotice />
      <p>{t("collect", { brand: STORE_NAME })}</p>
      <p>{t("payments")}</p>
    </PolicyPage>
  )
}
