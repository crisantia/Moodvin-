import { listCategories } from "@/lib/data/categories"
import { listCollections } from "@/lib/data/collections"
import { getAcceptedPaymentBadges } from "@/lib/data/payment"
import { listRegions } from "@/lib/data/regions"
import { buildCountryOptions } from "@/lib/regions/country-options"
import CountrySelect from "@/modules/layout/components/country-select"
import { Text, clx } from "@medusajs/ui"
import { getTranslations } from "next-intl/server"

import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { BRAND } from "@/lib/brand"
import BrandLogo from "@/modules/common/components/brand-logo"
import PaymentBadges from "@/modules/common/components/payment-badges"

export default async function Footer() {
  const [{ collections }, product_categories, regions, t, tNav, tCommon, paymentBadges] = await Promise.all([
    listCollections({
      offset: "0",
      limit: "6",
      fields: "id,handle,title",
    }),
    // Solo le categorie principali: le sottocategorie stanno nella loro pagina.
    listCategories({
      offset: 0,
      limit: 8,
      parent_category_id: "null",
      fields:
        "id,name,handle,parent_category_id,category_children.id,category_children.name,category_children.handle",
    }),
    listRegions(),
    getTranslations("footer"),
    getTranslations("nav"),
    getTranslations("common"),
    getAcceptedPaymentBadges(),
  ])
  const countryOptions = buildCountryOptions(regions ?? [])

  return (
    <footer className="border-t border-ui-border-base w-full">
      <div className="content-container flex flex-col w-full">
        <div className="flex flex-col gap-y-6 xsmall:flex-row items-start justify-between py-40">
          <div>
            <LocalizedClientLink
              href="/"
              aria-label={tNav("home")}
              className="inline-flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-neutral-300"
            >
              <BrandLogo className="h-9" />
            </LocalizedClientLink>
            <Text className="mt-3 max-w-xs txt-compact-small text-ui-fg-subtle">
              {t("tagline")}
            </Text>
          </div>
          <div className="text-small-regular gap-10 md:gap-x-16 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
            {product_categories && product_categories?.length > 0 && (
              <div className="flex flex-col gap-y-2">
                <span className="txt-small-plus txt-ui-fg-base">
                  {t("categories")}
                </span>
                <ul
                  className="grid grid-cols-1 gap-2"
                  data-testid="footer-categories"
                >
                  {product_categories?.slice(0, 6).map((c) => {
                    if (c.parent_category_id) {
                      return
                    }

                    const children =
                      c.category_children?.map((child) => ({
                        name: child.name,
                        handle: child.handle,
                        id: child.id,
                      })) || null

                    return (
                      <li
                        className="flex flex-col gap-2 text-ui-fg-subtle txt-small"
                        key={c.id}
                      >
                        <LocalizedClientLink
                          className={clx(
                            "hover:text-ui-fg-base",
                            children && "txt-small-plus"
                          )}
                          href={`/categories/${c.handle}`}
                          data-testid="category-link"
                        >
                          {c.name}
                        </LocalizedClientLink>
                        {children && (
                          <ul className="grid grid-cols-1 ml-3 gap-2">
                            {children &&
                              children.map((child) => (
                                <li key={child.id}>
                                  <LocalizedClientLink
                                    className="hover:text-ui-fg-base"
                                    href={`/categories/${child.handle}`}
                                    data-testid="category-link"
                                  >
                                    {child.name}
                                  </LocalizedClientLink>
                                </li>
                              ))}
                          </ul>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            {collections && collections.length > 0 && (
              <div className="flex flex-col gap-y-2">
                <span className="txt-small-plus txt-ui-fg-base">
                  {t("collections")}
                </span>
                <ul
                  className={clx(
                    "grid grid-cols-1 gap-2 text-ui-fg-subtle txt-small",
                    {
                      "grid-cols-2": (collections?.length || 0) > 3,
                    }
                  )}
                >
                  {collections?.slice(0, 6).map((c) => (
                    <li key={c.id}>
                      <LocalizedClientLink
                        className="hover:text-ui-fg-base"
                        href={`/collections/${c.handle}`}
                      >
                        {c.title}
                      </LocalizedClientLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-col gap-y-2">
              <span className="txt-small-plus txt-ui-fg-base">
                {t("customerService")}
              </span>
              <ul className="grid grid-cols-1 gap-y-2 text-ui-fg-subtle txt-small">
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/shipping"
                  >
                    {t("shipping")}
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/returns"
                  >
                    {t("returns")}
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/terms"
                  >
                    {t("terms")}
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/privacy"
                  >
                    {t("privacy")}
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/contact"
                  >
                    {t("contact")}
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    className="hover:text-ui-fg-base"
                    href="/search"
                  >
                    {t("search")}
                  </LocalizedClientLink>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="flex w-full mb-16 flex-col-reverse gap-4 small:flex-row small:items-center justify-between text-ui-fg-muted">
          <div className="flex flex-col gap-3 small:flex-row small:items-center small:gap-6">
            <Text className="txt-compact-small">
              {t("rights", { year: new Date().getFullYear(), brand: BRAND.name })}
            </Text>
            <PaymentBadges badges={paymentBadges} label={tCommon("paymentBadges.accepted")} />
          </div>
          <CountrySelect options={countryOptions} />
        </div>
      </div>
    </footer>
  )
}
