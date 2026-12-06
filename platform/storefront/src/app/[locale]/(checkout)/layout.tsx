import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import BrandLogo from "@/modules/common/components/brand-logo"
import { getTranslations } from "next-intl/server"

export default async function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const t = await getTranslations("nav")

  return (
    <div className="mb-2 w-full bg-white relative small:min-h-screen">
      <div className="h-16 bg-white">
        <nav className="flex h-full items-center content-container justify-between">
          <LocalizedClientLink
            className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-neutral-300"
            href="/"
            aria-label={t("home")}
          >
            <BrandLogo className="h-7" />
          </LocalizedClientLink>
        </nav>
      </div>
      <div className="relative bg-neutral-100" data-testid="checkout-container">
        {children}
      </div>
    </div>
  )
}
