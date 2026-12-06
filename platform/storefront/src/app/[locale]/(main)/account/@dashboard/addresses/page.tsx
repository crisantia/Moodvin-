import { getCountryCode } from "@/lib/i18n/server"
import { retrieveCustomer } from "@/lib/data/customer"
import { getRegion } from "@/lib/data/regions"
import AddressBook from "@/modules/account/components/address-book"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account")
  return {
    title: t("meta.addresses.title"),
    description: t("meta.addresses.description"),
  }
}

export default async function Addresses(props: {
  params: Promise<{ locale: string }>
}) {
  const countryCode = await getCountryCode()
  const customer = await retrieveCustomer()
  const region = await getRegion(countryCode)
  const t = await getTranslations("account")

  if (!customer || !region) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="addresses-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-4">
        <h1 className="text-2xl-semi">{t("addresses.title")}</h1>
        <p className="text-base-regular">{t("addresses.description")}</p>
      </div>
      <AddressBook customer={customer} region={region} />
    </div>
  )
}
