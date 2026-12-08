"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { bundleLineDiscount } from "@/lib/bundles/bundles"
import { taxModeForStore } from "@/lib/products/tax-display"
import { usePublicStore } from "@/lib/stores/public-store"
import { convertToLocale } from "@/lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { useLocale, useTranslations } from "next-intl"

/** Riga del carrello comprata come bundle: "Sconto bundle −X €" (lordo o netto come i prezzi). */
export default function BundleLineNote({ item, currencyCode }: { item: HttpTypes.StoreCartLineItem; currencyCode: string }) {
  const t = useTranslations("bundle")
  const mode = taxModeForStore(usePublicStore().id)
  const moneyLocale = LOCALE_TAGS[useLocale() as Locale]
  const amount = bundleLineDiscount(item, mode)
  if (!(amount > 0)) return null
  return (
    <span className="text-xs font-medium text-green-700" data-testid="bundle-line-discount">
      {t("lineDiscount", { amount: convertToLocale({ amount, currency_code: currencyCode, locale: moneyLocale }) })}
    </span>
  )
}
