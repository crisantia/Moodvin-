"use client"

import { PRODUCT_INDEX_NAME, priceAttribute } from "@/lib/search-client"
import { ChevronUpDown } from "@medusajs/icons"
import { useTranslations } from "next-intl"
import { useSortBy } from "react-instantsearch"

/** Etichette = chiavi di traduzione in store.sort. */
export const getSortItems = (currencyCode: string) => {
  const minPrice = priceAttribute("min_price", currencyCode)

  return [
    { value: PRODUCT_INDEX_NAME, label: "relevance" as const },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/created_at:desc`,
      label: "newest" as const,
    },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/${minPrice}:asc`,
      label: "priceAsc" as const,
    },
    {
      value: `${PRODUCT_INDEX_NAME}/sort/${minPrice}:desc`,
      label: "priceDesc" as const,
    },
  ]
}

const SortSelect = ({ currencyCode }: { currencyCode: string }) => {
  const t = useTranslations("store.sort")
  const { currentRefinement, options, refine } = useSortBy({
    items: getSortItems(currencyCode).map((item) => ({ ...item, label: t(item.label) })),
  })

  return (
    <div className="flex items-center gap-2 text-sm p-2 justify-between">
      <span className="text-neutral-500">{t("label")}</span>
      <div className="relative">
        <select
          className="w-full pr-8 overflow-hidden focus:outline-none appearance-none"
          title={t("title")}
          value={currentRefinement}
          onChange={(event) => refine(event.target.value)}
          data-testid="sort-by-container"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
          <ChevronUpDown className="w-4 h-4 text-neutral-500" />
        </div>
      </div>
    </div>
  )
}

export default SortSelect
