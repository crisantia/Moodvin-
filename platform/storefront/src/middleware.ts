import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"
import { MEDUSA_BACKEND_URL } from "@/lib/config"
import { buildStoreRegistry, resolveStore, StoreConfig, StoreId } from "@/lib/stores/registry"

const STORES = buildStoreRegistry(process.env)
const REGION_MAP_TTL_MS = 3600 * 1000

type RegionMapEntry = {
  regionMap: Map<string, HttpTypes.StoreRegion>
  updatedAt: number
}

/** Mappa paese -> region, una per negozio (ogni negozio ha i suoi paesi). */
const regionMapCache = new Map<StoreId, RegionMapEntry>()

async function getRegionMap(store: StoreConfig, cacheId: string) {
  const cached = regionMapCache.get(store.id)

  if (cached?.regionMap.size && cached.updatedAt > Date.now() - REGION_MAP_TTL_MS) {
    return cached.regionMap
  }

  const response = await fetch(`${MEDUSA_BACKEND_URL}/store/regions`, {
    headers: { "x-publishable-api-key": store.publishableKey },
    next: { revalidate: 3600, tags: [`regions-${store.id}-${cacheId}`] },
  })
  const json = await response.json()

  if (!response.ok) {
    throw new Error(json.message)
  }

  const regions: HttpTypes.StoreRegion[] = json.regions ?? []

  if (!regions.length) {
    throw new Error(`Nessuna region per il negozio ${store.id}: configurala in Medusa Admin.`)
  }

  const regionMap = new Map<string, HttpTypes.StoreRegion>()
  regions.forEach((region) => {
    region.countries?.forEach((country) => {
      if (country.iso_2) {
        regionMap.set(country.iso_2, region)
      }
    })
  })

  regionMapCache.set(store.id, { regionMap, updatedAt: Date.now() })
  return regionMap
}

/**
 * Resolves the country code from the URL, falling back to the store default.
 * Not IP-based, so crawlers and AI agents get a stable redirect.
 */
async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>,
  store: StoreConfig
) {
  try {
    let countryCode

    const urlCountryCode = request.nextUrl.pathname.split("/")[1]?.toLowerCase()

    if (urlCountryCode && regionMap.has(urlCountryCode)) {
      countryCode = urlCountryCode
    } else if (regionMap.has(store.defaultCountry)) {
      countryCode = store.defaultCountry
    } else if (regionMap.keys().next().value) {
      countryCode = regionMap.keys().next().value
    }

    return countryCode
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Middleware.ts: Error getting the country code. Did you set up regions in your Medusa Admin and define a NEXT_PUBLIC_MEDUSA_BACKEND_URL environment variable?"
      )
    }
  }
}

async function setCacheId(request: NextRequest, response: NextResponse) {
  const cacheId = request.nextUrl.searchParams.get("_medusa_cache_id")

  if (cacheId) {
    return cacheId
  }

  const newCacheId = crypto.randomUUID()
  response.cookies.set("_medusa_cache_id", newCacheId, { maxAge: 60 * 60 * 24 })
  return newCacheId
}

/**
 * Middleware: negozio dall'host, region e cache id.
 */
export async function middleware(request: NextRequest) {
  const store = resolveStore(request.headers.get("host"), STORES)

  if (!store) {
    return new NextResponse("Negozio non trovato", { status: 404 })
  }

  const searchParams = request.nextUrl.searchParams
  const cartId = searchParams.get("cart_id")
  const checkoutStep = searchParams.get("step")
  const cacheIdCookie = request.cookies.get("_medusa_cache_id")
  const cartIdCookie = request.cookies.get("_medusa_cart_id")

  let redirectUrl = request.nextUrl.href

  let response = NextResponse.redirect(redirectUrl, 307)

  // Set a cache id to invalidate the cache for this instance only
  const cacheId = await setCacheId(request, response)

  const regionMap = await getRegionMap(store, cacheId)

  const countryCode = regionMap && (await getCountryCode(request, regionMap, store))

  const urlHasCountryCode =
    countryCode && request.nextUrl.pathname.split("/")[1].includes(countryCode)

  const isRoot = request.nextUrl.pathname === "/" && countryCode && !cartId

  // Serve the page directly instead of redirecting to set the cache cookie, and
  // serve the default region at "/", so cookieless agents and crawlers get content.
  if ((urlHasCountryCode && (!cartId || cartIdCookie)) || isRoot) {
    const pageResponse = isRoot
      ? NextResponse.rewrite(new URL(`/${countryCode}`, request.url))
      : NextResponse.next()
    if (!cacheIdCookie) {
      pageResponse.cookies.set("_medusa_cache_id", cacheId, {
        maxAge: 60 * 60 * 24,
      })
    }
    return pageResponse
  }

  // check if the url is a static asset
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const redirectPath =
    request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname

  const queryString = request.nextUrl.search ? request.nextUrl.search : ""

  // If no country code is set, we redirect to the relevant region.
  if (!urlHasCountryCode && countryCode) {
    redirectUrl = `${request.nextUrl.origin}/${countryCode}${redirectPath}${queryString}`
    response = NextResponse.redirect(`${redirectUrl}`, 307)
  }

  // If a cart_id is in the params, we set it as a cookie and redirect to the address step.
  if (cartId && !checkoutStep) {
    redirectUrl = `${redirectUrl}&step=address`
    response = NextResponse.redirect(`${redirectUrl}`, 307)
    response.cookies.set("_medusa_cart_id", cartId, { maxAge: 60 * 60 * 24 })
  }

  return response
}

export const config = {
  // Runtime Node.js: legge le chiavi dei negozi dalle variabili d'ambiente a runtime.
  runtime: "nodejs",
  matcher: [
    "/((?!api|ucp|buy|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
