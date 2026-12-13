"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { convertToLocale } from "@/lib/util/money"
import {
  hitPricing,
  type ProductHit,
} from "@/modules/layout/components/search/hit"
import ProductCard from "@/modules/products/components/product-card"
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
    <ProductCard
      href={`/products/${hit.handle}`}
      title={hit.title ?? ""}
      thumbnail={hit.thumbnail as string | null}
      bleed
      price={
        pricing.min_price === null
          ? undefined
          : {
              amount: pricing.min_price,
              // Lo sconto si annuncia solo quando il riferimento Omnibus è caricato.
              original: pricing.on_sale && lowestPrior !== undefined ? pricing.original_price : null,
              lowestPrior: lowestPrior ?? null,
              currencyCode: pricing.currency_code,
              omnibus: true,
              // L'indice di ricerca contiene i prezzi di listino, IVA inclusa (setup-store).
              taxIncluded: true,
              // In sconto: prezzo e riferimento sono quelli della variante più economica ("Da X").
              formatAmount: isRange ? (price) => t("from", { price }) : undefined,
              label: isRange && !pricing.on_sale ? `${format(pricing.min_price)} - ${format(max!)}` : undefined,
            }
      }
    />
  )
}

export default ProductHitCard
