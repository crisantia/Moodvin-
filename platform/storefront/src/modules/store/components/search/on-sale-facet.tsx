"use client"

import { priceAttribute } from "@/lib/search-client"
import CheckboxWithLabel from "@/modules/common/components/checkbox"
import { Text } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import { useToggleRefinement } from "react-instantsearch"

import FacetSection from "./facet-section"

/** Only used to key the accordion section — the facet itself is per currency. */
export const ON_SALE_ATTRIBUTE = "on_sale"

const OnSaleFacet = ({ currencyCode }: { currencyCode: string }) => {
  const t = useTranslations("store.filters")
  const { value, refine } = useToggleRefinement({
    attribute: priceAttribute("on_sale", currencyCode),
    on: true,
  })

  return (
    <FacetSection value={ON_SALE_ATTRIBUTE} title={t("offers")}>
      <div className="flex items-center justify-between gap-x-2">
        <CheckboxWithLabel
          label={t("onSale")}
          checked={value.isRefined}
          onChange={() => refine(value)}
          data-testid="facet-on-sale"
        />
        {typeof value.onFacetValue?.count === "number" && (
          <Text className="text-xs text-neutral-500 tabular-nums">
            {value.onFacetValue.count}
          </Text>
        )}
      </div>
    </FacetSection>
  )
}

export default OnSaleFacet
