import { LOCALE_TAGS } from "@/i18n/locales"
import { getCountryCode } from "@/lib/i18n/server"
import { getStoreContext } from "@/lib/stores/context"
import { getProductByHandle } from "@/lib/data/products"
import { getRegion } from "@/lib/data/regions"
import { isVariantInStock } from "@/lib/util/inventory"
import {
  buildProductStructuredData,
  getPricedVariants,
  toJsonLd,
} from "@/lib/util/product-structured-data"
import { getSiteOrigin, STORE_NAME } from "@/lib/util/site"
import ProductTemplate from "@/modules/products/templates"
import { getLowestPrices } from "@/lib/data/price-history"
import { LowestPricesProvider } from "@/modules/products/components/product-price/lowest-prices"
import { getProductOffers } from "@/lib/data/offers"
import { getStoreFlags } from "@/lib/data/store-settings"
import { ProductOffersProvider } from "@/modules/products/components/offer-badges/offers-context"
import { HttpTypes } from "@medusajs/types"
import { Metadata } from "next"
import { notFound } from "next/navigation"

// Pagina dinamica: prezzi e disponibilità dipendono dal paese (cookie) e dal negozio (host).

type Props = {
  params: Promise<{ locale: string; handle: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, handle } = await props.params
  const region = await getRegion(await getCountryCode())

  if (!region) {
    notFound()
  }

  const product = await getProductByHandle(handle, region.id)

  if (!product) {
    notFound()
  }

  const [origin, store] = await Promise.all([getSiteOrigin(), getStoreContext()])
  const path = `/products/${product.handle}`
  const productUrl = `${origin}/${locale}${path}`
  const description = product.description || product.title

  return {
    title: `${product.title} | ${STORE_NAME}`,
    description,
    alternates: {
      canonical: productUrl,
      languages: Object.fromEntries(
        store.locales.map((code) => [LOCALE_TAGS[code], `${origin}/${code}${path}`])
      ),
      types: { "text/markdown": `${productUrl}.md` },
    },
    openGraph: {
      title: `${product.title} | ${STORE_NAME}`,
      description,
      url: productUrl,
      images: product.thumbnail ? [product.thumbnail] : [],
    },
  }
}

const ProductMetaTags = ({
  product,
  region,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
}) => {
  const variants = getPricedVariants(product)
  const cheapest = variants.reduce<HttpTypes.StoreProductVariant | undefined>(
    (min, v) =>
      !min ||
      v.calculated_price!.calculated_amount! <
        min.calculated_price!.calculated_amount!
        ? v
        : min,
    undefined
  )
  const currency = region.currency_code.toUpperCase()
  const amount = cheapest?.calculated_price?.calculated_amount?.toFixed(2)

  return (
    <>
      <meta property="og:type" content="product" />
      {amount && (
        <>
          <meta property="product:price:amount" content={amount} />
          <meta property="product:price:currency" content={currency} />
          <meta property="og:price:amount" content={amount} />
          <meta property="og:price:currency" content={currency} />
        </>
      )}
      <meta
        property="product:availability"
        content={variants.some(isVariantInStock) ? "in stock" : "out of stock"}
      />
    </>
  )
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const countryCode = await getCountryCode()
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  const pricedProduct = await getProductByHandle(params.handle, region.id)
  if (!pricedProduct) {
    notFound()
  }

  // Omnibus: prezzo più basso dei 30 giorni, solo per le varianti in sconto.
  const saleVariantIds = (pricedProduct.variants ?? [])
    .filter((v) => (v.calculated_price?.calculated_amount ?? 0) < (v.calculated_price?.original_amount ?? 0))
    .map((v) => v.id)
  const [origin, lowestPrices, storeFlags] = await Promise.all([
    getSiteOrigin(),
    getLowestPrices(saleVariantIds, region.currency_code),
    getStoreFlags(),
  ])
  // Etichette offerta ("3x2", "-20%"): solo con l'interruttore acceso in "Impostazioni negozio".
  const offers = storeFlags.offer_badges
    ? ((
        await getProductOffers([pricedProduct.id], {
          currencyCode: region.currency_code,
          regionId: region.id,
          countryCode,
        })
      )[pricedProduct.id] ?? [])
    : []
  const structuredData = buildProductStructuredData({
    product: pricedProduct,
    region,
    countryCode,
    productUrl: `${origin}/${params.locale}/products/${pricedProduct.handle}`,
  })

  return (
    <>
      <ProductMetaTags product={pricedProduct} region={region} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <LowestPricesProvider value={lowestPrices}>
        <ProductOffersProvider value={{ enabled: storeFlags.offer_badges, offers }}>
          <ProductTemplate
            product={pricedProduct}
            region={region}
            countryCode={countryCode}
          />
        </ProductOffersProvider>
      </LowestPricesProvider>
    </>
  )
}
