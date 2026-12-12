"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { selectionTotals, unitPrice, type StoreBundle } from "@/lib/bundles/bundles"
import { useSession } from "@/lib/context/session-context"
import { addToCartBulk } from "@/lib/data/cart"
import { addBundleToCart } from "@/lib/data/bundles"
import { useCountryCode } from "@/lib/i18n/country-context"
import { taxModeForStore } from "@/lib/products/tax-display"
import { usePublicStore } from "@/lib/stores/public-store"
import { convertToLocale } from "@/lib/util/money"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import Thumbnail from "@/modules/products/components/thumbnail"
import { Button, clx, toast } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"
import { Fragment, useState } from "react"

type Props = { bundle: StoreBundle; currentProductId: string }

/**
 * Riquadro "Spesso comprati insieme", pensato prima per il telefono: miniature
 * con "+", una casella per ogni abbinato, totale aggiornato dal vivo. Lo
 * sconto vale solo con tutti gli articoli (i conti arrivano dal backend).
 */
export default function BundleBox({ bundle, currentProductId }: Props) {
  const t = useTranslations("bundle")
  const mode = taxModeForStore(usePublicStore().id)
  const moneyLocale = LOCALE_TAGS[useLocale() as Locale]
  const countryCode = useCountryCode()
  const { refreshSession } = useSession()
  const [selected, setSelected] = useState<Set<string>>(() => new Set(bundle.items.filter((i) => !i.is_main).map((i) => i.id)))
  const [adding, setAdding] = useState(false)

  const money = (amount: number) => convertToLocale({ amount, currency_code: bundle.currency_code, locale: moneyLocale })
  const totals = selectionTotals(bundle, selected, mode)
  const included = (id: string, isMain: boolean) => isMain || selected.has(id)

  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const onAdd = async () => {
    setAdding(true)
    try {
      if (totals.complete) {
        await addBundleToCart({
          bundleId: bundle.id,
          variants: Object.fromEntries(bundle.items.map((i) => [i.id, i.variant.id])),
          countryCode,
        })
      } else {
        await addToCartBulk({
          lineItems: bundle.items
            .filter((i) => included(i.id, i.is_main))
            .map((i) => ({ variant_id: i.variant.id, quantity: i.quantity })),
          countryCode,
        })
      }
      await refreshSession?.()
    } catch {
      toast.error(t("error"))
    } finally {
      setAdding(false)
    }
  }

  return (
    <section
      className="flex flex-col gap-4 rounded-lg bg-neutral-100 p-4 small:p-8"
      aria-labelledby="bundle-title"
      data-testid="product-bundle"
    >
      <h2 id="bundle-title" className="text-lg font-semibold text-neutral-950">
        {t("title")}
      </h2>

      {/* Miniature con "+" tra l'una e l'altra: scorrono in orizzontale sui telefoni stretti. */}
      <div className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-1">
        {bundle.items.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 && (
              <span aria-hidden className="shrink-0 px-1 text-xl font-light text-neutral-500">
                +
              </span>
            )}
            <LocalizedClientLink
              href={`/products/${item.product.handle}`}
              className={clx(
                "relative shrink-0 overflow-hidden rounded-md bg-white transition-opacity",
                included(item.id, item.is_main) ? "opacity-100" : "opacity-40"
              )}
            >
              <Thumbnail thumbnail={item.product.thumbnail} size="square" className="h-20 w-20 small:h-28 small:w-28" alt={item.product.title} />
              {item.quantity > 1 && (
                <span className="absolute bottom-1 right-1 rounded bg-neutral-900/80 px-1 text-xs text-white">×{item.quantity}</span>
              )}
            </LocalizedClientLink>
          </Fragment>
        ))}
      </div>

      <ul className="flex flex-col gap-2">
        {bundle.items.map((item) => {
          const checked = included(item.id, item.is_main)
          const isCurrent = item.product.id === currentProductId
          return (
            <li key={item.id}>
              <label
                className={clx(
                  "flex min-h-[44px] cursor-pointer items-start gap-3 text-sm",
                  item.is_main && "cursor-default"
                )}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-neutral-900"
                  checked={checked}
                  disabled={item.is_main}
                  onChange={() => toggle(item.id)}
                  aria-label={item.product.title}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-neutral-950">
                    {isCurrent && <span className="font-semibold">{t("thisItem")} </span>}
                    <span className={clx(!isCurrent && "line-clamp-2")}>{item.product.title}</span>
                  </span>
                  {item.variant.title && <span className="text-xs text-neutral-600">{item.variant.title}</span>}
                </span>
                <span className="shrink-0 text-right text-neutral-950">
                  {item.quantity > 1 && <span className="text-xs text-neutral-600">{item.quantity} × </span>}
                  {money(unitPrice(item, mode))}
                </span>
              </label>
            </li>
          )
        })}
      </ul>

      <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4 xsmall:flex-row xsmall:items-end xsmall:justify-between">
        <div className="flex flex-col" aria-live="polite">
          <span className="text-sm text-neutral-600">
            {totals.complete ? t("bundlePrice") : t("total", { count: totals.count })}
          </span>
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-2xl font-semibold text-neutral-950">{money(totals.total)}</span>
            {totals.savings > 0 && <s className="text-sm text-neutral-500">{money(totals.subtotal)}</s>}
          </span>
          {totals.savings > 0 ? (
            <span className="text-sm font-medium text-green-700">{t("save", { amount: money(totals.savings) })}</span>
          ) : (
            bundle.pricing[mode].discount > 0 && (
              <span className="text-sm text-neutral-600">{t("selectAll", { amount: money(bundle.pricing[mode].discount) })}</span>
            )
          )}
          <span className="text-xs text-neutral-500">{mode === "gross" ? t("vatIncluded") : t("vatExcluded")}</span>
        </div>
        <Button
          variant="primary"
          className="h-12 w-full rounded-full xsmall:w-auto xsmall:px-8"
          onClick={onAdd}
          isLoading={adding}
          disabled={adding}
          data-testid="bundle-add-button"
        >
          {totals.complete ? t("addAll") : t("addSome", { count: totals.count })}
        </Button>
      </div>
    </section>
  )
}
