import { BRAND } from "@/lib/brand"
import { getCollectionByHandle } from "@/lib/data/collections"
import { getCountryCode } from "@/lib/i18n/server"
import CollectionTemplate from "@/modules/collections/templates"
import { SortOptions } from "@/modules/store/components/refinement-list/sort-products"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

// Dinamica: prezzi dal paese scelto (cookie); generazione in anticipo per lingua non utile qui.

type Props = {
  params: Promise<{ handle: string; locale: string }>
  searchParams: Promise<{
    page?: string
    sortBy?: SortOptions
  }>
}

export const PRODUCT_LIMIT = 12

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    notFound()
  }

  const t = await getTranslations({ locale: params.locale, namespace: "store.meta" })
  const metadata = {
    title: `${collection.title} | ${BRAND.name}`,
    description: t("collectionDescription", { name: collection.title }),
  } as Metadata

  return metadata
}

export default async function CollectionPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams

  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    notFound()
  }

  return (
    <CollectionTemplate
      collection={collection}
      page={page}
      sortBy={sortBy}
      countryCode={await getCountryCode()}
    />
  )
}
