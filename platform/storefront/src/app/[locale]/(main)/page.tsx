import { LOCALE_TAGS } from "@/i18n/locales"
import { BRAND } from "@/lib/brand"
import { getCmsPage } from "@/lib/data/cms"
import { listRegions } from "@/lib/data/regions"
import { toJsonLd } from "@/lib/util/product-structured-data"
import { getCountryCode } from "@/lib/i18n/server"
import { getStoreContext } from "@/lib/stores/context"
import { getSiteOrigin, STORE_NAME } from "@/lib/util/site"
import { buildRegionsReturnPolicies } from "@/lib/util/store-policies"
import CmsBlocks from "@/modules/cms/components/cms-blocks"
import FeaturedProducts from "@/modules/home/components/featured-products"
import Hero from "@/modules/home/components/hero"
import SkeletonFeaturedProducts from "@/modules/skeletons/templates/skeleton-featured-products"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

// Pagina dinamica: prezzi e prodotti dipendono da negozio (host), lingua e paese (cookie).

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const [origin, store, t, cms] = await Promise.all([
    getSiteOrigin(),
    getStoreContext(),
    getTranslations({ locale, namespace: "footer" }),
    getCmsPage("home"),
  ])

  return {
    // SEO dal CMS se compilato, altrimenti i testi predefiniti.
    title: cms?.doc.seo?.title ?? `${BRAND.name} – ${t("tagline")}`,
    description: cms?.doc.seo?.description ?? t("tagline"),
    alternates: {
      canonical: `${origin}/${locale}`,
      // Un URL per lingua; x-default lascia scegliere la lingua al middleware.
      languages: {
        ...Object.fromEntries(
          store.locales.map((code) => [LOCALE_TAGS[code], `${origin}/${code}`])
        ),
        "x-default": origin,
      },
    },
  }
}

export default async function Home(props: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await props.params

  const [origin, regions, countryCode, cms] = await Promise.all([
    getSiteOrigin(),
    listRegions(),
    getCountryCode(),
    getCmsPage("home"),
  ])
  const homeUrl = `${origin}/${locale}`
  const returnPolicies = buildRegionsReturnPolicies(regions)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: STORE_NAME,
      url: origin,
      ...(returnPolicies.length
        ? { hasMerchantReturnPolicy: returnPolicies }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: STORE_NAME,
      url: homeUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${homeUrl}/search?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ]

  return (
    <div className="flex flex-col gap-y-2 m-2">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      {cms?.blocks.length ? (
        // Home dal CMS (platform/cms, pagina "home"). Gli hero del CMS usano h2:
        // l'unico h1 è il nome del negozio, per i lettori di schermo e la SEO.
        <>
          <h1 className="sr-only">{STORE_NAME}</h1>
          <CmsBlocks blocks={cms.blocks} countryCode={countryCode} prioritizeFirst />
        </>
      ) : (
        // Ripiego: CMS spento, non configurato o home non pubblicata.
        <>
          <Hero />
          <Suspense fallback={<SkeletonFeaturedProducts />}>
            <FeaturedProducts countryCode={countryCode} />
          </Suspense>
        </>
      )}
    </div>
  )
}
