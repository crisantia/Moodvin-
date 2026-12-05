import { listCategories } from "@/lib/data/categories"
import { listCollections } from "@/lib/data/collections"
import { listRegions } from "@/lib/data/regions"
import { UCP_MCP_PATH, UCP_REST_BASE_PATH } from "@/lib/ucp/ucp"
import { DEFAULT_LOCALE } from "@/i18n/locales"
import { getStoreContext } from "@/lib/stores/context"
import { getRequestOrigin, listCountryCodes, STORE_NAME } from "@/lib/util/site"

// Dipende dal negozio (host) e dal catalogo: si genera a ogni richiesta, mai in build.
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const origin = getRequestOrigin(request)

  const [regions, categories, { collections }] = await Promise.all([
    listRegions(),
    listCategories({ fields: "name,handle,parent_category_id", limit: 50 }),
    listCollections({ fields: "title,handle", limit: "50" }),
  ])

  const countries = listCountryCodes(regions)
  const store = await getStoreContext()
  const base = `${origin}/${store.defaultLocale ?? DEFAULT_LOCALE}`
  const currencies = Array.from(
    new Set(regions.map((r) => r.currency_code?.toUpperCase()).filter(Boolean))
  )

  const links = [
    ...categories
      .filter((c) => !c.parent_category_id)
      .map((c) => `- [${c.name}](${base}/categories/${c.handle})`),
    ...collections.map(
      (c) => `- [${c.title}](${base}/collections/${c.handle})`
    ),
  ]

  const body = `# ${STORE_NAME}

> B2B online store for company buyers. Ships to ${
    countries.length
  } countries. Prices in ${currencies.join(", ")}, shown excluding VAT.

URLs are prefixed with a two-letter language code (${store.locales.join(
    ", "
  )}), for example \`${base}\`. The shipping country, which sets currency and pricing, is chosen in the store and kept in a cookie. Ships to: ${countries.join(
    ", "
  )}.

Anyone can browse, add to cart and check out. Signed-in company employees also get company pricing, spending limits, approval workflows and quotes from their account.

## Shop
- [All products](${base}/store)
${links.join("\n")}
- Search: ${base}/search?q={query}

## Buying
- Product pages list every variant with SKU, price and stock, and contain an add-to-cart form that posts \`quantity[{variant_id}]={n}\` fields to ${base}/cart/add.
- Append \`.md\` to a product URL (or send \`Accept: text/markdown\`) for a Markdown version with variant IDs, prices and stock.
- Checkout link: ${origin}/buy/{variant_id}:{quantity},{variant_id}:{quantity}
- [Cart](${base}/cart)

## Policies
- [Shipping information](${base}/shipping)
- [Return policy](${base}/returns)
- [Terms of service](${base}/terms)
- [Privacy policy](${base}/privacy)
- [Contact](${base}/contact)

## For agents
- [Sitemap](${origin}/sitemap.xml)
- [UCP profile](${origin}/.well-known/ucp)
- UCP MCP endpoint: ${origin}${UCP_MCP_PATH}
- UCP REST endpoint: ${origin}${UCP_REST_BASE_PATH}
`

  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  })
}
