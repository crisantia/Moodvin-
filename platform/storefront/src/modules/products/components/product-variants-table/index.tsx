"use client"

import { addToCartEventBus } from "@/lib/data/cart-event-bus"
import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import {
  maxQuantity,
  selectableOptions,
  stockStatus,
  variantValue,
} from "@/lib/products/variant-selection"
import { displayPrice, taxModeForStore } from "@/lib/products/tax-display"
import { usePublicStore } from "@/lib/stores/public-store"
import { MAX_QUANTITY } from "@/lib/ucp/ucp"
import { convertToLocale } from "@/lib/util/money"
import ShoppingBag from "@/modules/common/icons/shopping-bag"
import ProductPrice from "@/modules/products/components/product-price"
import QuantityStepper from "@/modules/products/components/quantity-stepper"
import StockBadge from "@/modules/products/components/stock-badge"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"
import { FormEvent, useMemo, useState, useSyncExternalStore } from "react"

type Props = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
}

/**
 * Ordine multiplo per il negozio aziende (B2B): una riga per variante, con
 * quantità per ognuna e un solo "Aggiungi". Mobile first: ogni riga è una
 * scheda (valori e SKU sopra, prezzo, disponibilità e quantità sotto) e da
 * 512px diventa una riga unica. Niente tabella larga con scorrimento orizzontale.
 * I valori si allineano per id opzione, non per posizione.
 */
export default function ProductVariantsTable({ product, region }: Props) {
  const t = useTranslations("product")
  const locale = useLocale() as Locale
  const options = useMemo(() => selectableOptions(product.options, product.variants), [product.options, product.variants])
  const variants = product.variants ?? []
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [added, setAdded] = useState(false)
  // Senza JavaScript il bottone resta attivo e il form invia le quantità.
  const isHydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  const chosen = variants.filter((v) => (quantities[v.id] ?? 0) > 0)
  const totalQuantity = chosen.reduce((sum, v) => sum + quantities[v.id], 0)
  // B2B: importi IVA esclusa (lib/products/tax-display.ts), come il prezzo in alto.
  const mode = taxModeForStore(usePublicStore().id)
  const unitPrice = (v: HttpTypes.StoreProductVariant) => displayPrice(v.calculated_price, mode)?.amount
  const currency = variants.find((v) => v.calculated_price?.currency_code)?.calculated_price?.currency_code ?? ""
  const format = (amount: number) => convertToLocale({ amount, currency_code: currency, locale: LOCALE_TAGS[locale] })
  const totalAmount = chosen.reduce(
    (sum, v) => sum + (unitPrice(v) ?? 0) * quantities[v.id],
    0
  )

  const setQuantity = (variantId: string, quantity: number) => {
    setQuantities((current) => ({ ...current, [variantId]: quantity }))
    setAdded(false)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!totalQuantity) return

    addToCartEventBus.emitCartAdd({
      lineItems: chosen.map((variant) => ({
        productVariant: { ...variant, product },
        quantity: quantities[variant.id],
      })),
      regionId: region.id,
    })
    setQuantities({})
    setAdded(true)
    window.setTimeout(() => setAdded(false), 2500)
  }

  const describe = (variant: HttpTypes.StoreProductVariant) =>
    options.map((o) => variantValue(variant, o.id)).filter(Boolean).join(" · ") || variant.title || variant.sku || ""

  return (
    <form
      method="post"
      action={`/${locale}/cart/add`}
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4"
      {...{
        toolname: "add_to_cart",
        tooldescription:
          "Add product variants to the shopping cart. Set a quantity for each variant to add.",
      }}
    >
      <ProductPrice product={product} />

      <ul
        className="flex flex-col divide-y divide-ui-border-base overflow-hidden rounded-xl border border-ui-border-base bg-white"
        aria-label={t("variants")}
        data-testid="variants-list"
      >
        {variants.map((variant) => {
          const status = stockStatus(variant)
          const max = maxQuantity(variant, MAX_QUANTITY)
          const quantity = quantities[variant.id] ?? 0
          const price = unitPrice(variant)
          const label = describe(variant)
          return (
            <li
              key={variant.id}
              className={clx(
                "flex flex-col gap-3 p-4 transition-colors xsmall:flex-row xsmall:items-center xsmall:gap-4",
                quantity > 0 && "bg-neutral-50"
              )}
              data-testid="variant-row"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ui-fg-base">
                  {options.length > 0
                    ? options.map((option, index) => {
                        const value = variantValue(variant, option.id)
                        return value ? (
                          <span key={option.id}>
                            {index > 0 && <span className="px-1 text-ui-fg-muted">·</span>}
                            <span className="sr-only">{option.title}: </span>
                            {value}
                          </span>
                        ) : null
                      })
                    : label}
                </p>
                {variant.sku && (
                  <p className="mt-0.5 truncate font-mono text-xs text-ui-fg-muted" title={variant.sku}>
                    {variant.sku}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 xsmall:justify-end">
                <div className="flex flex-col items-start xsmall:items-end">
                  <span className="text-sm font-semibold tabular-nums text-ui-fg-base">
                    {price != null ? format(price) : "—"}
                  </span>
                  <StockBadge status={status} className="text-xs" />
                </div>
                <QuantityStepper
                  name={`quantity[${variant.id}]`}
                  value={quantity}
                  onChange={(q) => setQuantity(variant.id, q)}
                  max={max}
                  label={t("quantityFor", { variant: label })}
                  disabled={status.kind === "out"}
                />
              </div>
            </li>
          )
        })}
      </ul>

      <button
        type="submit"
        disabled={isHydrated && totalQuantity === 0}
        className={clx(
          "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-base font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2",
          isHydrated && totalQuantity === 0
            ? "cursor-not-allowed bg-neutral-200 text-ui-fg-muted"
            : "bg-ui-fg-base text-white hover:bg-neutral-800"
        )}
        data-testid="add-product-button"
      >
        <ShoppingBag className="text-current" fill={added ? "currentColor" : "none"} />
        {added
          ? t("added")
          : isHydrated && totalQuantity === 0
            ? t("bulkEmpty")
            : isHydrated
              ? t("bulkAdd", { count: totalQuantity, total: format(totalAmount) })
              : t("addToCart")}
      </button>
    </form>
  )
}
