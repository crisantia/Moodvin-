import { BRAND } from "@/lib/brand"
import { getCategoryByHandle, listCategories } from "@/lib/data/categories"
import { getCountryCode } from "@/lib/i18n/server"
import CategoryTemplate from "@/modules/categories/templates"
import { SortOptions } from "@/modules/store/components/refinement-list/sort-products"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

// Dinamica: prezzi dal paese scelto (cookie).

type Props = {
  params: Promise<{ category: string[]; locale: string }>
  searchParams: Promise<{
    sortBy?: SortOptions
    page?: string
  }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params

  try {
    const product_category = await getCategoryByHandle(params.category)
    const t = await getTranslations({ locale: params.locale, namespace: "store.meta" })

    const title = product_category.name

    const description = product_category.description ?? t("categoryDescription", { name: title })

    return {
      title: `${title} | ${BRAND.name}`,
      description,
      alternates: {
        canonical: `${params.category.join("/")}`,
      },
    }
  } catch (error) {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams

  const categories = await listCategories()

  const currentCategory = categories.find(
    (category) => category.handle === params.category.join("/")
  )

  if (!currentCategory) {
    notFound()
  }

  return (
    <CategoryTemplate
      categories={categories}
      currentCategory={currentCategory}
      sortBy={sortBy}
      page={page}
      countryCode={await getCountryCode()}
    />
  )
}
