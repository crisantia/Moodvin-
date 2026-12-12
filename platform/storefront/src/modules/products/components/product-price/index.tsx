"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { toShownUnits } from "@/lib/products/discount"
import { quantityTiers } from "@/lib/products/quantity-tiers"
import { displayPrice, taxModeForStore } from "@/lib/products/tax-display"
import { usePublicStore } from "@/lib/stores/public-store"
import { convertToLocale } from "@/lib/util/money"
import SalePrice from "@/modules/products/components/sale-price"
import OfferBadges from "@/modules/products/components/offer-badges"
import { useProductOffers } from "@/modules/products/components/offer-badges/offers-context"
import { offerBadges } from "@/lib/products/offer-badges"
import { HttpTypes } from "@medusajs/types"
import { useLocale, useTranslations } from "next-intl"
import { useLowestPrices } from "./lowest-prices"

type Props = {
  product: HttpTypes.StoreProduct
  /** Variante scelta: se c'è si mostra il suo prezzo, altrimenti "Da" il più basso. */
  variant?: HttpTypes.StoreProductVariant
  /** Versione piccola (barra fissa su mobile). */
  compact?: boolean
}

/**
 * Prezzo della pagina prodotto, formattato nella lingua del cliente. Privati:
 * IVA inclusa; aziende (B2B): IVA esclusa (lib/products/tax-display.ts).
 * Con uno sconto: badge, riferimento barrato (Omnibus) e risparmio (SalePrice);
 * con prezzi per quantità: "Acquista di più, risparmia".
 */
export default function ProductPrice({ product, variant, compact }: Props) {
  const t = useTranslations("product")
  const locale = useLocale() as Locale
  const mode = taxModeForStore(usePublicStore().id)
  const lowest = useLowestPrices()
  const productOffers = useProductOffers()

  const priced = (product.variants ?? [])
    .map((v) => ({ variant: v, price: displayPrice(v.calculated_price, mode) }))
    .filter((p): p is { variant: HttpTypes.StoreProductVariant; price: NonNullable<typeof p.price> } => !!p.price)
  const cheapest = [...priced].sort((a, b) => a.price.amount - b.price.amount)[0]
  const shown = variant ? priced.find((p) => p.variant.id === variant.id) : cheapest

  if (!shown) {
    return <div className="h-9 w-32 animate-pulse rounded bg-neutral-200" />
  }

  const price = shown.price
  const calculatedAmount = shown.variant.calculated_price?.calculated_amount
  const format = (amount: number) =>
    convertToLocale({ amount, currency_code: price.currencyCode, locale: LOCALE_TAGS[locale] })
  const isRange = !variant && new Set(priced.map((p) => p.price.amount)).size > 1

  const shownTiers = (v: HttpTypes.StoreProductVariant) =>
    quantityTiers(
      (v as HttpTypes.StoreProductVariant & { prices?: Parameters<typeof quantityTiers>[0] }).prices,
      price.currencyCode,
      price.amount,
      calculatedAmount ? price.amount / calculatedAmount : 1
    )
  const tiers = variant && !compact ? shownTiers(variant) : []

  // Etichette offerta accanto al prezzo ("3x2", "Da 3 pz: -20%"), solo con l'interruttore acceso.
  const badges =
    productOffers.enabled && !compact
      ? offerBadges({ offers: productOffers.offers, tiers: shownTiers(shown.variant), unitAmount: price.amount, max: 3 })
      : []

  return (
    <div className="flex flex-col gap-0.5" aria-live={compact ? undefined : "polite"}>
      <SalePrice
        amount={price.amount}
        original={price.original}
        lowestPrior={toShownUnits(lowest[shown.variant.id], calculatedAmount, price.amount)}
        currencyCode={price.currencyCode}
        omnibus={mode === "gross"}
        formatAmount={isRange ? (s) => t("from", { price: s }) : undefined}
        size="lg"
        compact={compact}
        testId={compact ? undefined : "product-price"}
      />
      {badges.length > 0 && <OfferBadges badges={badges} className="mt-1" />}
      <span className="text-xs text-ui-fg-muted">{price.taxIncluded ? t("taxIncluded") : t("taxExcluded")}</span>
      {tiers.length > 0 && (
        <p className="mt-1 rounded-md bg-green-50 px-2 py-1.5 text-sm text-green-900" data-testid="quantity-tiers">
          <span className="font-medium">{t("sale.tiersTitle")}</span>{" "}
          {tiers.map((tier) => t("sale.tier", { min: tier.min, price: format(tier.amount) })).join(" · ")}
        </p>
      )}
    </div>
  )
}
