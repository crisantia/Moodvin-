"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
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
 * in italiano, €1,259.00 in inglese). L'etichetta IVA viene dal dato di Medusa
 * (is_calculated_price_tax_inclusive), non è scritta a mano.
 */
export default function ProductPrice({ product, variant, compact }: Props) {
  const t = useTranslations("product")
  const locale = useLocale() as Locale

  const priced = (product.variants ?? []).filter((v) => v.calculated_price?.calculated_amount != null)
  const cheapest = [...priced].sort(
    (a, b) => (a.calculated_price?.calculated_amount ?? 0) - (b.calculated_price?.calculated_amount ?? 0)
  )[0]
  const shown = variant ?? cheapest
  const price = shown?.calculated_price

  if (!price || price.calculated_amount == null) {
    return <div className="h-9 w-32 animate-pulse rounded bg-neutral-200" />
  }

  const format = (amount: number) =>
    convertToLocale({ amount, currency_code: price.currency_code ?? "", locale: LOCALE_TAGS[locale] })

  const amounts = new Set(priced.map((v) => v.calculated_price?.calculated_amount))
  const isRange = !variant && amounts.size > 1
  const isSale = price.calculated_price?.price_list_type === "sale"
  const hasDiscount = price.original_amount != null && price.original_amount > price.calculated_amount
  const amount = format(price.calculated_amount)

  return (
    <div className="flex flex-col gap-0.5" aria-live={compact ? undefined : "polite"}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span
          className={clx(compact ? "text-lg" : "text-2xl", "font-semibold tabular-nums text-ui-fg-base", isSale && "text-ui-fg-error")}
          data-testid={compact ? undefined : "product-price"}
          data-value={price.calculated_amount}
        >
          {isRange ? t("from", { price: amount }) : amount}
        </span>
        {hasDiscount && (
          <span
            className="text-sm text-ui-fg-muted line-through tabular-nums"
            data-testid="original-product-price"
            data-value={price.original_amount}
          >
            {format(price.original_amount as number)}
          </span>
        )}
      </div>
      <span className="text-xs text-ui-fg-muted">
        {price.is_calculated_price_tax_inclusive ? t("taxIncluded") : t("taxExcluded")}
      </span>
    </div>
  )
}
