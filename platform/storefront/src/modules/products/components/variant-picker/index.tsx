"use client"

import { addToCartEventBus } from "@/lib/data/cart-event-bus"
import {
  findVariant,
  initialSelection,
  isColorOption,
  maxQuantity,
  missingOptions,
  selectableOptions,
  selectValue,
  type Selection,
  stockStatus,
  swatchColor,
  valueState,
} from "@/lib/products/variant-selection"
import { MAX_QUANTITY } from "@/lib/ucp/ucp"
import ShoppingBag from "@/modules/common/icons/shopping-bag"
import ProductPrice from "@/modules/products/components/product-price"
import QuantityStepper from "@/modules/products/components/quantity-stepper"
import StockBadge from "@/modules/products/components/stock-badge"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import { FormEvent, useEffect, useMemo, useRef, useState } from "react"

type Props = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
}

/**
 * Selettore varianti per il negozio privati (B2C), mobile first:
 * opzioni come pulsanti (colori con pallino), prezzo e disponibilità della
 * variante scelta, quantità e "Aggiungi al carrello". Su telefono una barra
 * fissa in basso tiene prezzo e bottone sempre a portata di pollice.
 * La variante scelta va nell'URL (?variant=) per link condivisibili.
 */
export default function VariantPicker({ product, region }: Props) {
  const t = useTranslations("product")
  const locale = useLocale()
  const searchParams = useSearchParams()
  const variants = product.variants ?? []
  const options = useMemo(() => selectableOptions(product.options, product.variants), [product.options, product.variants])

  const [selection, setSelection] = useState<Selection>(() =>
    initialSelection(variants, options, searchParams.get("variant"))
  )
  const [quantity, setQuantity] = useState(1)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  const [showStickyBar, setShowStickyBar] = useState(false)
  const actionsRef = useRef<HTMLDivElement>(null)

  // Prodotto senza opzioni reali: c'è una sola variante.
  const variant = options.length ? findVariant(variants, options, selection) : variants[0]
  const missing = missingOptions(options, selection)
  const status = stockStatus(variant)
  const max = maxQuantity(variant, MAX_QUANTITY)
  const canBuy = !!variant && status.kind !== "out"

  // Variante nell'URL senza ricaricare la pagina (Next aggiorna useSearchParams).
  useEffect(() => {
    if (!options.length) return
    const url = new URL(window.location.href)
    if (variant) url.searchParams.set("variant", variant.id)
    else url.searchParams.delete("variant")
    if (url.href !== window.location.href) window.history.replaceState(null, "", url)
  }, [variant, options.length])

  // La quantità non supera mai le giacenze della variante scelta.
  useEffect(() => {
    setQuantity((q) => Math.min(Math.max(q, 1), Math.max(max, 1)))
  }, [max])

  // Barra fissa su mobile solo quando i pulsanti principali sono fuori schermo.
  useEffect(() => {
    const node = actionsRef.current
    if (!node || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) => setShowStickyBar(!entry.isIntersecting))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const choose = (optionId: string, value: string) => {
    setSelection((current) => selectValue(variants, current, optionId, value))
    setHighlight(null)
    setAdded(false)
  }

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault()
    if (missing.length) {
      // Porta il cliente sull'opzione che manca, invece di un bottone disattivato muto.
      setHighlight(missing[0].id)
      const target = document.getElementById(`option-${missing[0].id}`)
      target?.scrollIntoView({ behavior: "smooth", block: "center" })
      target?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true })
      return
    }
    if (!variant || !canBuy) return

    addToCartEventBus.emitCartAdd({
      lineItems: [{ productVariant: { ...variant, product }, quantity }],
      regionId: region.id,
    })
    setAdded(true)
    window.setTimeout(() => setAdded(false), 2500)
  }

  const buttonLabel = missing.length
    ? t("choose", { option: missing[0].title })
    : !canBuy
      ? t("outOfStock")
      : added
        ? t("added")
        : t("addToCart")

  const buttonClass =
    "inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-medium xsmall:px-6 xsmall:text-base outline-none transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed"
  const buttonTone = canBuy || missing.length
    ? "bg-ui-fg-base text-white hover:bg-neutral-800"
    : "bg-neutral-200 text-ui-fg-muted"

  return (
    <form
      method="post"
      action={`/${locale}/cart/add`}
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-6"
      {...{
        toolname: "add_to_cart",
        tooldescription: "Add one product variant to the cart: choose variant_id and quantity.",
      }}
    >
      <ProductPrice product={product} variant={variant} />

      {options.map((option) => {
        const selected = selection[option.id]
        const color = isColorOption(option.title)
        return (
          <fieldset
            key={option.id}
            id={`option-${option.id}`}
            className={clx(
              "flex flex-col gap-3 rounded-lg transition-shadow",
              highlight === option.id && "ring-2 ring-ui-fg-error ring-offset-4 ring-offset-neutral-100"
            )}
            data-testid="variant-option"
          >
            <legend className="mb-3 text-sm text-ui-fg-subtle">
              {selected ? (
                <>
                  {option.title}: <span className="font-medium text-ui-fg-base">{selected}</span>
                </>
              ) : (
                <span className={clx(highlight === option.id && "font-medium text-ui-fg-error")}>
                  {t("choose", { option: option.title })}
                </span>
              )}
            </legend>
            <div className="flex flex-wrap gap-2">
              {option.values.map((value) => {
                const state = valueState(variants, selection, option.id, value)
                const isSelected = selected === value
                const swatch = color ? swatchColor(value) : undefined
                return (
                  <label
                    key={value}
                    title={state === "unavailable" ? t("unavailable") : state === "out_of_stock" ? t("outOfStock") : undefined}
                    className={clx(
                      "relative inline-flex min-h-11 min-w-11 cursor-pointer select-none items-center justify-center gap-2 rounded-full border bg-white px-4 text-sm transition-colors",
                      "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-400 has-[:focus-visible]:ring-offset-2",
                      isSelected
                        ? "border-ui-fg-base font-medium text-ui-fg-base shadow-[inset_0_0_0_1px_currentColor]"
                        : "border-ui-border-base text-ui-fg-base hover:border-ui-fg-muted",
                      state === "out_of_stock" && "text-ui-fg-muted line-through decoration-1",
                      state === "unavailable" && "cursor-not-allowed border-dashed opacity-40"
                    )}
                    data-testid="variant-value"
                    data-state={state}
                  >
                    <input
                      type="radio"
                      name={`option[${option.id}]`}
                      value={value}
                      checked={isSelected}
                      disabled={state === "unavailable"}
                      onChange={() => choose(option.id, value)}
                      className="sr-only"
                    />
                    {swatch && (
                      <span
                        className="size-5 shrink-0 rounded-full border border-black/10"
                        style={{ backgroundColor: swatch }}
                        aria-hidden
                      />
                    )}
                    {value}
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}

      {variant && <StockBadge status={status} />}

      {variant && <input type="hidden" name="variant_id" value={variant.id} />}
      {/* Senza JavaScript i pulsanti non scelgono la variante: elenco semplice. */}
      <noscript>
        <select name="variant_id" className="w-full rounded-md border px-3 py-2" aria-label={t("variants")}>
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title}
            </option>
          ))}
        </select>
      </noscript>

      <div ref={actionsRef} className="flex items-center gap-3">
        <QuantityStepper
          name="quantity"
          value={quantity}
          onChange={setQuantity}
          min={1}
          max={Math.max(max, 1)}
          label={t("quantity")}
          disabled={!canBuy}
          className="h-12"
          data-testid="product-quantity"
        />
        <button
          type="submit"
          disabled={!!variant && !canBuy}
          className={clx(buttonClass, buttonTone)}
          data-testid="add-product-button"
        >
          <ShoppingBag className="hidden shrink-0 text-current xsmall:block" fill={added ? "currentColor" : "none"} />
          <span className="truncate">{buttonLabel}</span>
        </button>
      </div>

      {/* Barra fissa su telefono e tablet: prezzo + bottone sempre raggiungibili. */}
      <div
        className={clx(
          "fixed inset-x-0 bottom-0 z-40 border-t border-ui-border-base bg-white/95 px-4 pt-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur transition-transform duration-200 small:hidden",
          "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          showStickyBar ? "translate-y-0" : "pointer-events-none translate-y-full"
        )}
        aria-hidden={!showStickyBar}
        data-testid="sticky-add-to-cart"
      >
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-ui-fg-muted">{variant?.title ?? product.title}</p>
            <ProductPrice product={product} variant={variant} compact />
          </div>
          <button
            type="button"
            tabIndex={showStickyBar ? 0 : -1}
            onClick={() => handleSubmit()}
            disabled={!!variant && !canBuy}
            className={clx(buttonClass, buttonTone, "h-11 max-w-[60%] flex-none px-5 text-sm")}
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </form>
  )
}
