import { listRegions } from "@/lib/data/regions"
import { buildCountryOptions } from "@/lib/regions/country-options"
import { SEARCH_PRICE_CURRENCIES } from "@/lib/search-client"
import { getStoreContext } from "@/lib/stores/context"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import BrandLogo from "@/modules/common/components/brand-logo"
import { MegaMenuWrapper } from "@/modules/layout/components/mega-menu"
import NavSessionActions from "@/modules/layout/components/nav-session-actions"
import PreferencesMenu from "@/modules/layout/components/preferences-menu"
import Search from "@/modules/layout/components/search"
import SkeletonMegaMenu from "@/modules/skeletons/components/skeleton-mega-menu"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

export async function NavigationHeader({
  currencyCode = SEARCH_PRICE_CURRENCIES[0],
}: {
  currencyCode?: string
}) {
  const [regions, store, t] = await Promise.all([listRegions(), getStoreContext(), getTranslations("nav")])
  const countries = buildCountryOptions(regions ?? [])

  return (
    <div className="sticky top-0 inset-x-0 group bg-white text-zinc-900 small:p-4 p-2 text-sm border-b duration-200 border-ui-border-base z-50">
      <header className="flex w-full content-container relative small:mx-auto justify-between">
        <div className="small:mx-auto flex justify-between items-center min-w-full">
          <div className="flex items-center small:space-x-4">
            <LocalizedClientLink
              className="flex items-center w-fit rounded-md outline-none focus-visible:ring-2 focus-visible:ring-neutral-300"
              href="/"
              aria-label={t("home")}
              data-testid="nav-brand-link"
            >
              <BrandLogo className="small:h-8 h-7" />
            </LocalizedClientLink>

            <nav>
              <ul className="space-x-4 hidden small:flex">
                <li>
                  <Suspense fallback={<SkeletonMegaMenu />}>
                    <MegaMenuWrapper />
                  </Suspense>
                </li>
              </ul>
            </nav>
          </div>
          <div className="flex justify-end items-center gap-2">
            <Search currencyCode={currencyCode} />

            <PreferencesMenu countries={countries} locales={store.locales} />

            <div className="h-4 w-px bg-neutral-300" />

            <NavSessionActions />
          </div>
        </div>
      </header>
    </div>
  )
}
