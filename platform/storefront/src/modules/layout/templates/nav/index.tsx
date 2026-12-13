import { listRegions } from "@/lib/data/regions"
import { buildCountryOptions } from "@/lib/regions/country-options"
import { SEARCH_PRICE_CURRENCIES } from "@/lib/search-client"
import { getStoreContext } from "@/lib/stores/context"
import BrandLogo from "@/modules/common/components/brand-logo"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { MenuIcon } from "@/modules/common/icons/line-icons"
import { MegaMenuWrapper } from "@/modules/layout/components/mega-menu"
import { MobileMenuWrapper } from "@/modules/layout/components/mobile-menu"
import NavSessionActions from "@/modules/layout/components/nav-session-actions"
import PreferencesMenu from "@/modules/layout/components/preferences-menu"
import Search from "@/modules/layout/components/search"
import SkeletonMegaMenu from "@/modules/skeletons/components/skeleton-mega-menu"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

/**
 * Header sottile e minimale.
 * - Telefono (56px): hamburger + logo a sinistra; cerca, account, carrello a destra.
 *   Categorie, preventivo e "Paese e lingua" stanno nel menu (MobileMenu).
 * - Desktop (72px): logo, categorie in maiuscoletto, poi cerca, "IT ⌄",
 *   preventivo, account, carrello.
 */
export async function NavigationHeader({
  currencyCode = SEARCH_PRICE_CURRENCIES[0],
}: {
  currencyCode?: string
}) {
  const [regions, store, t] = await Promise.all([listRegions(), getStoreContext(), getTranslations("nav")])
  const countries = buildCountryOptions(regions ?? [])

  return (
    <div className="sticky inset-x-0 top-0 z-50 border-b border-brand-line bg-white text-sm text-brand-ink">
      <header className="content-container flex h-14 items-center justify-between gap-4 small:h-[72px] small:gap-10">
        <div className="flex min-w-0 items-center gap-1 small:gap-10">
          <Suspense
            fallback={
              // Senza JavaScript (o in attesa delle categorie) porta al catalogo.
              <LocalizedClientLink
                href="/store"
                aria-label={t("openMenu")}
                className="-ml-2 inline-flex h-11 w-11 items-center justify-center small:hidden"
              >
                <MenuIcon />
              </LocalizedClientLink>
            }
          >
            <MobileMenuWrapper countries={countries} locales={store.locales} />
          </Suspense>

          <LocalizedClientLink
            className="flex w-fit shrink-0 items-center outline-none focus-visible:ring-2 focus-visible:ring-brand-aqua"
            href="/"
            aria-label={t("home")}
            data-testid="nav-brand-link"
          >
            <BrandLogo className="h-6 small:h-7" />
          </LocalizedClientLink>

          <nav aria-label={t("categories")} className="hidden small:block">
            <Suspense fallback={<SkeletonMegaMenu />}>
              <MegaMenuWrapper />
            </Suspense>
          </nav>
        </div>

        <div className="-mr-1 flex shrink-0 items-center small:gap-1">
          <Search currencyCode={currencyCode} />

          <div className="hidden small:block">
            <PreferencesMenu countries={countries} locales={store.locales} />
          </div>

          <NavSessionActions />
        </div>
      </header>
    </div>
  )
}
