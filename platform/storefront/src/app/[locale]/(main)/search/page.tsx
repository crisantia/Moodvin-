import { getCountryCode } from "@/lib/i18n/server"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { listProducts } from "@/lib/data/products"
import { getRegion } from "@/lib/data/regions"
import ProductPreview from "@/modules/products/components/product-preview"
import SearchForm from "@/modules/search/components/search-form"
import { productGridStyles } from "@/modules/common/components/ui/styles"

const RESULT_LIMIT = 24

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ q?: string | string[] }>
}

const getQuery = (q?: string | string[]) =>
  (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 200) ?? ""

export async function generateMetadata(props: Props): Promise<Metadata> {
  const query = getQuery((await props.searchParams).q)
  const { locale } = await props.params
  const t = await getTranslations({ locale, namespace: "store.search" })
  return {
    title: query ? t("resultsFor", { query }) : t("title"),
    robots: { index: false, follow: true },
  }
}

export default async function SearchPage(props: Props) {
  const { locale } = await props.params
  const countryCode = await getCountryCode()
  const query = getQuery((await props.searchParams).q)
  const t = await getTranslations("store.search")

  const region = await getRegion(countryCode)
  if (!region) {
    notFound()
  }

  const { response } = query
    ? await listProducts({
        countryCode,
        queryParams: {
          q: query,
          limit: RESULT_LIMIT,
          fields:
            "*variants.calculated_price,*variants.options,+variants.inventory_quantity",
        },
      })
    : { response: { products: [], count: 0 } }

  return (
    <div className="content-container py-6" data-testid="search-container">
      <h1 className="text-2xl-semi mb-6">
        {query ? t("resultsFor", { query }) : t("title")}
      </h1>
      <SearchForm
        locale={locale}
        defaultValue={query}
        className="mb-8 max-w-xl"
      />
      {query && (
        <p className="text-small-regular text-ui-fg-subtle mb-6">
          {t("count", { count: response.count })}
        </p>
      )}
      {query && response.products.length === 0 ? (
        <p className="text-ui-fg-subtle">
          {t("noResults")}
        </p>
      ) : (
        <ul
          className={productGridStyles()}
          data-testid="search-results"
        >
          {response.products.map((product) => (
            <li key={product.id}>
              <ProductPreview product={product} region={region} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
