import { retrieveCart } from "@/lib/data/cart"
import { retrieveCustomer } from "@/lib/data/customer"
import { getStripePublishableKey } from "@/lib/data/payment-config"
import { requiresLoginToCheckout } from "@/lib/checkout/access"
import { getStoreContext } from "@/lib/stores/context"
import Wrapper from "@/modules/checkout/components/payment-wrapper"
import CheckoutForm from "@/modules/checkout/templates/checkout-form"
import CheckoutSummary from "@/modules/checkout/templates/checkout-summary"
import { B2BCart } from "@/types/global"
import { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { notFound, redirect } from "next/navigation"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("checkout.meta")
  return { title: t("title") }
}

export default async function Checkout(props: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const searchParams = await props.searchParams
  const cartId = searchParams.cartId as string
  const cart = (await retrieveCart(cartId)) as B2BCart

  if (!cart) {
    return notFound()
  }

  const customer = await retrieveCustomer()

  // Negozio aziende: alla cassa solo con login (anche aprendo l'URL a mano).
  if (!customer && requiresLoginToCheckout((await getStoreContext()).id)) {
    redirect(`/${await getLocale()}/account`)
  }

  // Chiave pubblicabile Stripe dall'Admin (a runtime), altrimenti quella del build.
  const stripePublishableKey = await getStripePublishableKey()

  return (
    <Wrapper cart={cart} stripePublishableKey={stripePublishableKey}>
      <div className="grid grid-cols-1 small:grid-cols-[1fr_416px] content-container gap-2 py-24 h-full">
        <CheckoutForm cart={cart} customer={customer} />
        <div className="relative">
          <CheckoutSummary cart={cart} />
        </div>
      </div>
    </Wrapper>
  )
}
