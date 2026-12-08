import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { displayPrice, taxModeForStore } from "@/lib/products/tax-display"
import { stockStatus } from "@/lib/products/variant-selection"
import { getStoreContext } from "@/lib/stores/context"
import { convertToLocale } from "@/lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Text, clx } from "@medusajs/ui"
import { getLocale, getTranslations } from "next-intl/server"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import Thumbnail from "../thumbnail"
import PreviewAddToCart from "./preview-add-to-cart"
import PreviewPrice from "./price"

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
  const locale = (await getLocale()) as Locale
  const mode = taxModeForStore((await getStoreContext()).id)

  // Prezzo più basso tra le varianti, con o senza IVA secondo il negozio.
  const cheapest = (product.variants ?? [])
    .map((v) => displayPrice(v.calculated_price, mode))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .sort((a, b) => a.amount - b.amount)[0]
  const format = (amount: number) =>
    convertToLocale({ amount, currency_code: cheapest?.currencyCode ?? "", locale: LOCALE_TAGS[locale] })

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
            <PreviewPrice
              price={format(cheapest.amount)}
              original={cheapest.original != null ? format(cheapest.original) : undefined}
            />
          )}
          {cheapest && (
            <Text className="text-neutral-600 text-[0.6rem]">
              {cheapest.taxIncluded ? t("taxIncluded") : t("taxExcluded")}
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
