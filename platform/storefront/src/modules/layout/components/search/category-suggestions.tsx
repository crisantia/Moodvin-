"use client"

import {
  buildCategorySuggestions,
  CategoryHitDocument,
} from "@/lib/search/category-suggestions"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { Text } from "@medusajs/ui"
import type { Hit } from "instantsearch.js"
import { useTranslations } from "next-intl"
import { Configure, Index, useHits } from "react-instantsearch"

import type { ProductHit } from "./hit"

/** Indice esposto su /store/search (backend: src/search/category.ts). */
export const CATEGORY_INDEX_NAME = "category"
const MAX_SUGGESTIONS = 4

type Props = {
  productHits: ProductHit[]
  onNavigate: () => void
}

function CategoryList({ productHits, onNavigate }: Props) {
  const t = useTranslations("search")
  const { items } = useHits<Hit<CategoryHitDocument>>()
  const suggestions = buildCategorySuggestions(
    items,
    productHits.map((hit) => hit.category),
    MAX_SUGGESTIONS
  )

  if (!suggestions.length) {
    return null
  }

  return (
    <section aria-labelledby="search-categories-title" data-testid="search-categories">
      <Text
        id="search-categories-title"
        className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-neutral-500"
      >
        {t("categories")}
      </Text>
      <ul className="flex flex-col">
        {suggestions.map((suggestion) => (
          <li key={suggestion.key}>
            <LocalizedClientLink
              href={suggestion.href}
              onClick={onNavigate}
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-zinc-900 outline-none hover:bg-neutral-100 focus-visible:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-300"
              data-testid="search-category-suggestion"
            >
              <span>{suggestion.name}</span>
              {suggestion.count !== null && (
                <span className="text-xs text-neutral-500">{suggestion.count}</span>
              )}
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Blocco "Categories" del pannello di ricerca. Interroga l'indice delle
 * categorie nella stessa richiesta dei prodotti (InstantSearch <Index>).
 */
export default function CategorySuggestions(props: Props) {
  return (
    <Index indexName={CATEGORY_INDEX_NAME}>
      <Configure hitsPerPage={MAX_SUGGESTIONS} />
      <CategoryList {...props} />
    </Index>
  )
}
