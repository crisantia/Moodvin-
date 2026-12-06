"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { displayPrice, taxModeForStore } from "@/lib/products/tax-display"
import { usePublicStore } from "@/lib/stores/public-store"
import { convertToLocale } from "@/lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"

type Props = {
  product: HttpTypes.StoreProduct
  /** Variante scelta: se c'è si mostra il suo prezzo, altrimenti "Da" il più basso. */
  variant?: HttpTypes.StoreProductVariant
  /** Versione piccola (barra fissa su mobile). */
  compact?: boolean
}

/**
 * Prezzo della pagina prodotto, formattato nella lingua del cliente (1.259,00 €
 * in italiano, €1,259.00 in inglese). Privati: IVA inclusa; aziende (B2B): IVA
 * esclusa (lib/products/tax-display.ts). L'etichetta dice cosa mostra davvero.
 */
export default function ProductPrice({ product, variant, compact }: Props) {
  const t = useTranslations("product")
  const locale = useLocale() as Locale
  const mode = taxModeForStore(usePublicStore().id)

  const priced = (product.variants ?? [])
    .map((v) => ({ variant: v, price: displayPrice(v.calculated_price, mode) }))
    .filter((p): p is { variant: HttpTypes.StoreProductVariant; price: NonNullable<typeof p.price> } => !!p.price)
  const cheapest = [...priced].sort((a, b) => a.price.amount - b.price.amount)[0]
  const shown = variant ? priced.find((p) => p.variant.id === variant.id) : cheapest

  if (!shown) {
    return <div className="h-9 w-32 animate-pulse rounded bg-neutral-200" />
  }

  const price = shown.price
  const format = (amount: number) =>
    convertToLocale({ amount, currency_code: price.currencyCode, locale: LOCALE_TAGS[locale] })

  const isRange = !variant && new Set(priced.map((p) => p.price.amount)).size > 1
  const isSale = shown.variant.calculated_price?.calculated_price?.price_list_type === "sale"
  const amount = format(price.amount)

  return (
    <div className="flex flex-col gap-0.5" aria-live={compact ? undefined : "polite"}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span
          className={clx(compact ? "text-lg" : "text-2xl", "font-semibold tabular-nums text-ui-fg-base", isSale && "text-ui-fg-error")}
          data-testid={compact ? undefined : "product-price"}
          data-value={price.amount}
        >
          {isRange ? t("from", { price: amount }) : amount}
        </span>
        {price.original != null && (
          <span
            className="text-sm text-ui-fg-muted line-through tabular-nums"
            data-testid="original-product-price"
            data-value={price.original}
          >
            {format(price.original)}
          </span>
        )}
      </div>
      <span className="text-xs text-ui-fg-muted">
        {price.taxIncluded ? t("taxIncluded") : t("taxExcluded")}
      </span>
    </div>
  )
}
