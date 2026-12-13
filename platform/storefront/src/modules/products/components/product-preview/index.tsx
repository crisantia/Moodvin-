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
import ProductCard, { type ProductCardStock } from "@/modules/products/components/product-card"
import { HttpTypes } from "@medusajs/types"
import { getTranslations } from "next-intl/server"
import PreviewAddToCart from "./preview-add-to-cart"

export default async function ProductPreview({
  product,
  region,
  bleed,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  /** Griglia a tutta larghezza sul telefono: il testo rientra di 12px dal bordo. */
  bleed?: boolean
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
  // Nella scheda la disponibilità si vede solo se scarsa o esaurita (ProductCard).
  const stock: ProductCardStock = statuses.some((s) => s.kind === "in_stock")
    ? { kind: "in_stock", label: t("inStock") }
    : statuses.some((s) => s.kind === "low")
      ? {
          kind: "low",
          label: t("lowStock", {
            count: statuses.reduce((sum, s) => sum + (s.kind === "low" ? s.count : 0), 0),
          }),
        }
      : { kind: "out", label: t("outOfStock") }

  return (
    <ProductCard
      href={`/products/${product.handle}`}
      title={product.title ?? ""}
      subtitle={product.subtitle}
      thumbnail={product.thumbnail}
      images={product.images}
      price={
        cheapest
          ? {
              amount: cheapest.price.amount,
              original: cheapest.price.original,
              lowestPrior,
              currencyCode: cheapest.price.currencyCode,
              omnibus: mode === "gross",
              taxIncluded: cheapest.price.taxIncluded,
            }
          : undefined
      }
      badges={badges}
      stock={stock}
      action={<PreviewAddToCart product={product} region={region} />}
      bleed={bleed}
    />
  )
}
