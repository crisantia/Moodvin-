"use client"

import { getLowestPricesByProduct, type LowestPrices } from "@/lib/data/price-history"
import useSearchSettled from "@/lib/hooks/use-search-settled"
import { hitPricing, type ProductHit } from "@/modules/layout/components/search/hit"
import SkeletonProductGrid from "@/modules/skeletons/templates/skeleton-product-grid"
import { Container, Text } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { useHits, useInstantSearch, useStats } from "react-instantsearch"

import ProductHitCard from "./product-hit-card"
import SearchPagination from "./search-pagination"
import { productGridStyles } from "@/modules/common/components/ui/styles"

const SearchResults = ({ currencyCode }: { currencyCode: string }) => {
  const t = useTranslations("store.filters")
  const { items } = useHits<ProductHit>()
  const { nbHits } = useStats()
  const { status, error } = useInstantSearch()
  const { isSettled } = useSearchSettled()

  // Omnibus: prezzo più basso dei 30 giorni, solo per i prodotti in sconto della pagina.
  const saleIds = items.filter((hit) => hitPricing(hit, currencyCode).on_sale).map((hit) => hit.objectID).sort().join(",")
  const [lowest, setLowest] = useState<{ key: string; prices: LowestPrices }>({ key: "", prices: {} })
  useEffect(() => {
    if (!saleIds) return
    let active = true
    getLowestPricesByProduct(saleIds.split(","), currencyCode).then((prices) => {
      if (active) setLowest({ key: saleIds, prices })
    })
    return () => {
      active = false
    }
  }, [saleIds, currencyCode])

  if (status === "error") {
    const errorStatus = (error as unknown as { status?: number } | undefined)
      ?.status

    return (
      <Container className="flex flex-col gap-2 text-center text-sm">
        <Text className="text-ui-fg-error font-medium">
          {t("loadError")}{errorStatus ? ` (${errorStatus})` : ""}
        </Text>
        {error?.message && (
          <Text className="text-ui-fg-error text-xs break-words">
            {error.message}
          </Text>
        )}
      </Container>
    )
  }

  if (!items.length && !isSettled) {
    return <SkeletonProductGrid />
  }

  return (
    <div className="flex flex-col gap-4">
      <Text className="text-sm text-neutral-500" data-testid="product-count">
        {t("productCount", { count: nbHits })}
      </Text>

      {items.length === 0 ? (
        <Container className="text-center text-sm text-neutral-500">
          {t("noResults")}
        </Container>
      ) : (
        <ul
          className={productGridStyles({ bleed: true })}
          data-testid="products-list"
        >
          {items.map((hit) => (
            <li key={hit.objectID}>
              <ProductHitCard
                hit={hit}
                currencyCode={currencyCode}
                lowestPrior={lowest.key === saleIds ? lowest.prices[hit.objectID] : undefined}
              />
            </li>
          ))}
        </ul>
      )}

      <SearchPagination />
    </div>
  )
}

export default SearchResults
