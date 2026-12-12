"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { useCart } from "@/lib/context/cart-context"
import { useSession } from "@/lib/context/session-context"
import { getStoreFlags } from "@/lib/data/store-settings"
import { checkSpendingLimit } from "@/lib/util/check-spending-limit"
import { getCheckoutStep } from "@/lib/util/get-checkout-step"
import { convertToLocale } from "@/lib/util/money"
import AppliedPromotions from "@/modules/cart/components/applied-promotions"
import PromotionCode from "@/modules/checkout/components/promotion-code"
import ApprovalStatusBanner from "@/modules/cart/components/approval-status-banner"
import ItemsTemplate from "@/modules/cart/templates/items"
import Button from "@/modules/common/components/button"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import ShoppingBag from "@/modules/common/icons/shopping-bag"
import FreeShippingPriceNudge from "@/modules/shipping/components/free-shipping-price-nudge"
import { B2BCustomer } from "@/types"
import { StoreFreeShippingPrice } from "@/types/shipping-option/http"
import { ExclamationCircle, LockClosedSolidMini } from "@medusajs/icons"
import { checkoutEntry } from "@/lib/checkout/access"
import { itemsSubtotal, totalsBreakdown } from "@/lib/checkout/totals"
import { taxModeForStore } from "@/lib/products/tax-display"
import { usePublicStore } from "@/lib/stores/public-store"
import { StoreCart } from "@medusajs/types"
import { Drawer, Text } from "@medusajs/ui"
import { useTranslations, useLocale } from "next-intl"
import { usePathname } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

type CartDrawerProps = {
  customer: B2BCustomer | null
  freeShippingPrices: StoreFreeShippingPrice[]
}

const CartDrawer = ({
  customer,
  freeShippingPrices,
  ...props
}: CartDrawerProps) => {
  const moneyLocale = LOCALE_TAGS[useLocale() as Locale]
  const [activeTimer, setActiveTimer] = useState<NodeJS.Timeout | undefined>(
    undefined
  )
  const t = useTranslations("cart")
  const [isOpen, setIsOpen] = useState(false)

  const open = () => setIsOpen(true)
  const close = () => setIsOpen(false)

  const { cart } = useCart()
  const { refreshSession } = useSession()

  // Campo "codice sconto" solo se acceso in Admin → "Impostazioni negozio".
  // Finché non si sa, non si mostra (niente campo che appare e poi sparisce).
  const [showPromoCode, setShowPromoCode] = useState(false)
  useEffect(() => {
    let active = true
    getStoreFlags()
      .then((flags) => active && setShowPromoCode(flags.cart_drawer_promo_code))
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const items = cart?.items || []
  const promotions = cart?.promotions || []

  const totalItems =
    items?.reduce((acc, item) => {
      return acc + item.quantity
    }, 0) || 0

  const store = usePublicStore()
  // IVA inclusa per i privati, esclusa per le aziende (lib/checkout/totals.ts).
  const subtotal = useMemo(() => (cart ? itemsSubtotal(cart, taxModeForStore(store.id)) : 0), [cart, store.id])
  // Con uno sconto: subtotale prima dello sconto + riga "Sconto" (stessi conti di carrello e checkout).
  const discountLines = useMemo(() => {
    if (!cart) return null
    const { lines } = totalsBreakdown(cart, taxModeForStore(store.id))
    const discount = lines.find((l) => l.key === "discount")
    return discount ? { subtotal: lines[0].amount, discount: discount.amount } : null
  }, [cart, store.id])

  const spendLimitExceeded = useMemo(
    () => checkSpendingLimit(cart, customer),
    [cart, customer]
  )

  const itemRef = useRef<number>(totalItems || 0)

  const timedOpen = () => {
    if (isOpen) {
      return
    }

    open()

    const timer = setTimeout(close, 5000)

    setActiveTimer(timer)
  }

  // Clean up the timer when the component unmounts
  useEffect(() => {
    return () => {
      if (activeTimer) {
        clearTimeout(activeTimer)
      }
    }
  }, [activeTimer])

  const pathname = usePathname()

  const cancelTimer = () => {
    if (activeTimer) {
      clearTimeout(activeTimer)
    }
  }

  // open cart dropdown when modifying the cart items, but only if we're not on the cart page
  useEffect(() => {
    if (
      itemRef.current !== totalItems &&
      !pathname.includes("/cart") &&
      !pathname.includes("/account")
    ) {
      timedOpen()
      return
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalItems, itemRef.current])

  //close cart drawer when navigating to a different page
  useEffect(() => {
    cancelTimer()
    close()
  }, [pathname])

  const checkoutStep = cart ? getCheckoutStep(cart) : undefined
  // Privati anche come ospiti, aziende solo con login (lib/checkout/access.ts).
  const entry = checkoutEntry({
    storeId: store.id,
    loggedIn: !!customer,
    checkoutPath: checkoutStep ? `/checkout?step=${checkoutStep}` : "/checkout",
  })
  const checkoutPath = entry.href

  return (
    <>
      {isOpen && (
        <div className="fixed inset-[-2rem] z-10 backdrop-blur-sm p-0" />
      )}
      <Drawer
        onMouseEnter={cancelTimer}
        className="rounded-none m-0 p-0 bg-none z-50"
        open={isOpen}
        onOpenChange={setIsOpen}
        {...(props as any)}
      >
        <Drawer.Trigger asChild>
          <button className="transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden outline-none txt-compact-small-plus gap-x-1.5 px-3 py-1.5 rounded-full hover:bg-neutral-100">
            <ShoppingBag />
            <span className="text-sm font-normal hidden small:inline-block">
              {cart && items && items.length > 0
                ? convertToLocale({ locale: moneyLocale,
                    amount: subtotal,
                    currency_code: cart.currency_code,
                  })
                : t("button")}
            </span>
            <div className="bg-blue-500 text-white text-xs px-1.5 py-px rounded-full">
              {totalItems}
            </div>
          </button>
        </Drawer.Trigger>
        <Drawer.Content
          className="z-50 rounded-none m-0 p-0 inset-y-0 sm:right-0"
          onMouseEnter={cancelTimer}
        >
          <Drawer.Header className="flex self-center">
            <Drawer.Title>
              {totalItems > 0
                ? t("items", { count: totalItems })
                : t("empty")}
            </Drawer.Title>
          </Drawer.Header>
          {cart?.approvals && cart.approvals.length > 0 && (
            <div className="p-4">
              <ApprovalStatusBanner cart={cart} />
            </div>
          )}
          {promotions.length > 0 && !showPromoCode && (
            <div className="p-4">
              <AppliedPromotions promotions={promotions} />
            </div>
          )}
          <div className="flex flex-col gap-y-4 h-full self-stretch justify-between overflow-auto">
            {cart && cart.items && (
              <>
                <ItemsTemplate
                  cart={cart}
                  showBorders={false}
                  showTotal={false}
                />
                <div className="flex flex-col gap-y-3 w-full p-4">
                  {cart && freeShippingPrices && (
                    <FreeShippingPriceNudge
                      variant="inline"
                      cart={cart as StoreCart}
                      freeShippingPrices={freeShippingPrices}
                    />
                  )}
                  {showPromoCode && items.length > 0 && (
                    <PromotionCode cart={cart} onChange={refreshSession} />
                  )}
                  <div className="flex justify-between">
                    <Text>{t("subtotal")}</Text>
                    <Text>
                      {convertToLocale({ locale: moneyLocale,
                        amount: discountLines?.subtotal ?? subtotal,
                        currency_code: cart?.currency_code,
                      })}
                    </Text>
                  </div>
                  {discountLines && (
                    <div className="flex justify-between text-ui-fg-interactive" data-testid="cart-drawer-discount">
                      <Text>{t("totals.discount")}</Text>
                      <Text>
                        -{" "}
                        {convertToLocale({ locale: moneyLocale,
                          amount: discountLines.discount,
                          currency_code: cart?.currency_code,
                        })}
                      </Text>
                    </div>
                  )}
                  <div className="flex flex-col gap-y-2">
                    <LocalizedClientLink href="/cart">
                      <Button
                        variant="secondary"
                        className="w-full"
                        size="large"
                      >
                        {t("view")}
                      </Button>
                    </LocalizedClientLink>
                    <LocalizedClientLink href={checkoutPath}>
                      <Button
                        className="w-full"
                        size="large"
                        disabled={totalItems === 0 || spendLimitExceeded}
                      >
                        <LockClosedSolidMini />
                        {entry.needsLogin
                          ? t("loginToCheckout")
                          : spendLimitExceeded
                            ? t("spendingLimit.exceeded")
                            : t("checkout")}
                      </Button>
                    </LocalizedClientLink>
                    {spendLimitExceeded && (
                      <div className="flex items-center gap-x-2 bg-neutral-100 p-3 rounded-md shadow-borders-base">
                        <ExclamationCircle className="text-orange-500 w-fit overflow-visible" />
                        <p className="text-neutral-950 text-xs">
                          {t("spendingLimit.note")}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </Drawer.Content>
      </Drawer>
    </>
  )
}

export default CartDrawer
