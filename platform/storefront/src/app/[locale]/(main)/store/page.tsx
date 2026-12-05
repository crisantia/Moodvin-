import { getCountryCode } from "@/lib/i18n/server"
import { getRegion } from "@/lib/data/regions"
import SearchStoreTemplate from "@/modules/store/templates/search-store"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const dynamicParams = true

export const metadata: Metadata = {
  title: "Store",
  description: "Explore all of our products.",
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
