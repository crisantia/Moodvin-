"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { convertToLocale } from "@/lib/util/money"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import {
  hitPricing,
  type ProductHit,
} from "@/modules/layout/components/search/hit"
import Thumbnail from "@/modules/products/components/thumbnail"
import SalePrice from "@/modules/products/components/sale-price"
import { Text } from "@medusajs/ui"
import { useTranslations, useLocale } from "next-intl"

const ProductHitCard = ({
  hit,
  currencyCode,
  lowestPrior,
}: {
  hit: ProductHit
  currencyCode: string
  /** Prezzo più basso dei 30 giorni precedenti (Omnibus), se noto. */
  lowestPrior?: number | null
}) => {
  const t = useTranslations("product")
  const moneyLocale = LOCALE_TAGS[useLocale() as Locale]
  // Without a handle there's no product page to link to.
  if (!hit.handle) {
    return null
  }

  const pricing = hitPricing(hit, currencyCode)
  const format = (value: number) =>
    convertToLocale({ locale: moneyLocale, amount: value, currency_code: pricing.currency_code })

  const max = pricing.max_price ?? pricing.min_price
  const isRange = pricing.min_price !== null && (max ?? 0) > pricing.min_price

  return (
    <LocalizedClientLink href={`/products/${hit.handle}`} className="group block h-full">
      <div
        data-testid="product-wrapper"
        className="flex h-full w-full flex-col gap-3 relative p-4 bg-white shadow-borders-base rounded-lg group-hover:shadow-[0_0_0_4px_rgba(0,0,0,0.1)] transition-shadow ease-in-out duration-150"
      >
        <div className="aspect-square w-full p-4 small:p-6">
          <Thumbnail thumbnail={hit.thumbnail as string | null} size="square" />
        </div>

        <div className="flex flex-col txt-compact-medium">
          <Text className="line-clamp-2 text-ui-fg-base" title={hit.title ?? undefined} data-testid="product-title">
            {hit.title}
          </Text>
        </div>

        {pricing.min_price !== null && (
          <div className="mt-auto flex flex-col gap-0">
            {isRange && !pricing.on_sale ? (
              <Text className="text-neutral-950 font-medium">
                {`${format(pricing.min_price)} - ${format(max!)}`}
              </Text>
            ) : (
              // In sconto: prezzo e riferimento sono quelli della variante più economica ("Da X").
              <SalePrice
                amount={pricing.min_price}
                // Lo sconto si annuncia solo quando il riferimento Omnibus è caricato.
                original={pricing.on_sale && lowestPrior !== undefined ? pricing.original_price : null}
                lowestPrior={lowestPrior}
                currencyCode={pricing.currency_code}
                omnibus
                formatAmount={isRange ? (price) => t("from", { price }) : undefined}
                size="sm"
                testId="price"
              />
            )}
            {/* L'indice di ricerca contiene i prezzi di listino, IVA inclusa (setup-store). */}
            <Text className="text-neutral-600 text-[0.6rem]">{t("taxIncluded")}</Text>
          </div>
        )}
      </div>
    </LocalizedClientLink>
  )
}

export default ProductHitCard
