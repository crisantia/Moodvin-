import { listCategories } from "@/lib/data/categories"
import { listCollections } from "@/lib/data/collections"
import { getAcceptedPaymentBadges } from "@/lib/data/payment"
import { listRegions } from "@/lib/data/regions"
import { buildCountryOptions } from "@/lib/regions/country-options"
import CountrySelect from "@/modules/layout/components/country-select"
import { cx, focusRing, sectionTitleStyles } from "@/modules/common/components/ui/styles"
import type { ReactNode } from "react"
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

  const linkClass = cx(
    "inline-flex min-h-11 items-center text-sm text-brand-ink-soft transition-colors hover:text-brand-aqua small:min-h-0 small:py-1",
    focusRing
  )
  const service = [
    { href: "/shipping", label: t("shipping") },
    { href: "/returns", label: t("returns") },
    { href: "/terms", label: t("terms") },
    { href: "/privacy", label: t("privacy") },
    { href: "/contact", label: t("contact") },
    { href: "/search", label: t("search") },
  ]

  return (
    <footer className="w-full border-t border-brand-line bg-white text-brand-ink">
      <div className="content-container flex w-full flex-col">
        <div className="flex flex-col gap-10 py-12 small:flex-row small:justify-between small:gap-16 small:py-16">
          <div className="max-w-xs">
            <LocalizedClientLink href="/" aria-label={tNav("home")} className={cx("inline-flex", focusRing)}>
              <BrandLogo className="h-7" />
            </LocalizedClientLink>
            <p className="mt-4 text-sm leading-relaxed text-brand-ink-soft">{t("tagline")}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 small:grid-cols-3 small:gap-x-16">
            {product_categories && product_categories.length > 0 && (
              <FooterColumn title={t("categories")}>
                <ul className="flex flex-col" data-testid="footer-categories">
                  {product_categories
                    .filter((c) => !c.parent_category_id)
                    .slice(0, 6)
                    .map((c) => (
                      <li key={c.id}>
                        <LocalizedClientLink className={linkClass} href={`/categories/${c.handle}`} data-testid="category-link">
                          {c.name}
                        </LocalizedClientLink>
                      </li>
                    ))}
                </ul>
              </FooterColumn>
            )}
            {collections && collections.length > 0 && (
              <FooterColumn title={t("collections")}>
                <ul className="flex flex-col">
                  {collections.slice(0, 6).map((c) => (
                    <li key={c.id}>
                      <LocalizedClientLink className={linkClass} href={`/collections/${c.handle}`}>
                        {c.title}
                      </LocalizedClientLink>
                    </li>
                  ))}
                </ul>
              </FooterColumn>
            )}
            <FooterColumn title={t("customerService")}>
              <ul className="flex flex-col">
                {service.map((link) => (
                  <li key={link.href}>
                    <LocalizedClientLink className={linkClass} href={link.href}>
                      {link.label}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </FooterColumn>
          </div>
        </div>
        <div className="flex w-full flex-col-reverse gap-5 border-t border-brand-line py-6 small:flex-row small:items-center small:justify-between">
          <div className="flex flex-col gap-4 small:flex-row small:items-center small:gap-8">
            <p className="text-caption text-brand-muted">
              {t("rights", { year: new Date().getFullYear(), brand: BRAND.name })}
            </p>
            <PaymentBadges badges={paymentBadges} label={tCommon("paymentBadges.accepted")} />
          </div>
          <CountrySelect options={countryOptions} />
        </div>
      </div>
    </footer>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className={sectionTitleStyles}>{title}</h2>
      {children}
    </div>
  )
}
