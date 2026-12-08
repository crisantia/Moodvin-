import { getProductOffers } from "@/lib/data/offers"
import { getLowestPrices } from "@/lib/data/price-history"
import { getStoreFlags } from "@/lib/data/store-settings"
import { getCountryCode } from "@/lib/i18n/server"
import { offerBadges } from "@/lib/products/offer-badges"
import { quantityTiers } from "@/lib/products/quantity-tiers"
import { toShownUnits } from "@/lib/products/discount"
import { displayPrice, taxModeForStore } from "@/lib/products/tax-display"
import { stockStatus } from "@/lib/products/variant-selection"
import { getStoreContext } from "@/lib/stores/context"
import { HttpTypes } from "@medusajs/types"
import { Text, clx } from "@medusajs/ui"
import { getTranslations } from "next-intl/server"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import Thumbnail from "../thumbnail"
import PreviewAddToCart from "./preview-add-to-cart"
import SalePrice from "@/modules/products/components/sale-price"
import OfferBadges from "@/modules/products/components/offer-badges"

export default async function ProductPreview({
  product,
  isFeatured,
  region,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
}) {
  if (!product) {
    return null
  }

  const t = await getTranslations("product")
  const mode = taxModeForStore((await getStoreContext()).id)

  // Prezzo più basso tra le varianti, con o senza IVA secondo il negozio.
  const cheapest = (product.variants ?? [])
    .map((v) => ({ variant: v, price: displayPrice(v.calculated_price, mode) }))
    .filter((p): p is { variant: HttpTypes.StoreProductVariant; price: NonNullable<typeof p.price> } => !!p.price)
    .sort((a, b) => a.price.amount - b.price.amount)[0]

  // Omnibus: storico prezzi solo se la variante mostrata è in sconto (poche richieste, in cache).
  const calculated = cheapest?.variant.calculated_price
  const onSale = !!cheapest && cheapest.price.original != null
  const lowestPrior =
    onSale && calculated
      ? toShownUnits(
          (await getLowestPrices([cheapest.variant.id], region.currency_code))[cheapest.variant.id],
          calculated.calculated_amount,
          cheapest.price.amount
        )
      : null

  // Etichette offerta ("3x2", "Da 3 pz: -20%"), solo se accese in "Impostazioni negozio".
  const flags = await getStoreFlags()
  const badges =
    flags.offer_badges && cheapest
      ? offerBadges({
          offers: (
            await getProductOffers([product.id], {
              currencyCode: region.currency_code,
              regionId: region.id,
              countryCode: await getCountryCode(),
            })
          )[product.id],
          tiers: quantityTiers(
            (cheapest.variant as HttpTypes.StoreProductVariant & { prices?: Parameters<typeof quantityTiers>[0] }).prices,
            cheapest.price.currencyCode,
            cheapest.price.amount,
            calculated?.calculated_amount ? cheapest.price.amount / calculated.calculated_amount : 1
          ),
          unitAmount: cheapest.price.amount,
        })
      : []

  // Disponibile se almeno una variante si può comprare; "ultimi pezzi" se tutte scarseggiano.
  const statuses = (product.variants ?? []).map((v) => stockStatus(v))
  const stock = statuses.some((s) => s.kind === "in_stock")
    ? { label: t("inStock"), dot: "text-green-500" }
    : statuses.some((s) => s.kind === "low")
      ? {
          label: t("lowStock", {
            count: statuses.reduce((sum, s) => sum + (s.kind === "low" ? s.count : 0), 0),
          }),
          dot: "text-orange-500",
        }
      : { label: t("outOfStock"), dot: "text-red-500" }

  return (
    <LocalizedClientLink href={`/products/${product.handle}`} className="group block h-full">
      <div
        data-testid="product-wrapper"
        className="flex h-full w-full flex-col gap-3 relative p-4 bg-white shadow-borders-base rounded-lg group-hover:shadow-[0_0_0_4px_rgba(0,0,0,0.1)] transition-shadow ease-in-out duration-150"
      >
        <OfferBadges badges={badges} variant="ribbon" />
        <div className="aspect-square w-full p-4 small:p-6">
          <Thumbnail
            thumbnail={product.thumbnail}
            images={product.images}
            alt={product.title}
            size="square"
            isFeatured={isFeatured}
          />
        </div>
        <div className="flex flex-col txt-compact-medium">
          {product.subtitle && <Text className="text-neutral-600 text-xs">{product.subtitle}</Text>}
          <Text className="line-clamp-2 text-ui-fg-base" title={product.title ?? undefined} data-testid="product-title">
            {product.title}
          </Text>
        </div>
        {/* mt-auto: prezzo e disponibilità sempre in fondo, allineati tra le schede. */}
        <div className="mt-auto flex flex-col gap-0">
          {cheapest && (
            <SalePrice
              amount={cheapest.price.amount}
              original={cheapest.price.original}
              lowestPrior={lowestPrior}
              currencyCode={cheapest.price.currencyCode}
              omnibus={mode === "gross"}
              size="sm"
              testId="price"
            />
          )}
          {cheapest && (
            <Text className="text-neutral-600 text-[0.6rem]">
              {cheapest.price.taxIncluded ? t("taxIncluded") : t("taxExcluded")}
            </Text>
          )}
        </div>
        <div className="flex justify-between">
          <div className="flex flex-row gap-1 items-center">
            <span className={stock.dot} aria-hidden>
              •
            </span>
            <Text className="text-neutral-600 text-xs" data-testid="product-stock">
              {stock.label}
            </Text>
          </div>
          <PreviewAddToCart product={product} region={region} />
        </div>
      </div>
    </LocalizedClientLink>
  )
}
