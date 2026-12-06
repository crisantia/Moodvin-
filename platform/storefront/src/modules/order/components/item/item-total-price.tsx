import { useLocale } from "next-intl"
import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { clx } from "@medusajs/ui"

import { getPercentageDiff } from "@/lib/util/get-precentage-diff"
import { convertToLocale } from "@/lib/util/money"
import { HttpTypes } from "@medusajs/types"

type ItemTotalPriceProps = {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  currencyCode: string
}

const ItemTotalPrice = ({ item, currencyCode }: ItemTotalPriceProps) => {
  const moneyLocale = LOCALE_TAGS[useLocale() as Locale]
  const originalPrice = item.original_total || item.total || 0
  const currentPrice = item.total || 0
  const hasReducedPrice = currentPrice < originalPrice

  return (
    <div className="flex flex-col gap-x-2 text-ui-fg-subtle items-end">
      <div className="text-left">
        {hasReducedPrice && (
          <div>
            <p>
              <span className="line-through">
                {convertToLocale({ locale: moneyLocale,
                  amount: originalPrice,
                  currency_code: currencyCode,
                })}
              </span>
            </p>

            <span className="text-ui-fg-interactive">
              -{getPercentageDiff(originalPrice, currentPrice)}%
            </span>
          </div>
        )}
        <span
          className={clx("text-base-regular", {
            "text-ui-fg-interactive": hasReducedPrice,
          })}
        >
          {convertToLocale({ locale: moneyLocale,
            amount: currentPrice,
            currency_code: currencyCode,
          })}
        </span>
      </div>
    </div>
  )
}

export default ItemTotalPrice
