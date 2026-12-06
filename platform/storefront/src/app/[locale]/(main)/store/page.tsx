import { getCountryCode } from "@/lib/i18n/server"
import { getRegion } from "@/lib/data/regions"
import SearchStoreTemplate from "@/modules/store/templates/search-store"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

export const dynamicParams = true

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const t = await getTranslations({ locale, namespace: "store.meta" })
  return { title: t("title"), description: t("description") }
}

export default async function StorePage(props: {
  params: Promise<{ locale: string }>
}) {
  const countryCode = await getCountryCode()
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  return <SearchStoreTemplate currencyCode={region.currency_code} />
}
