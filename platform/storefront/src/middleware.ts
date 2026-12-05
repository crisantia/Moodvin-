import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"
import { MEDUSA_BACKEND_URL } from "@/lib/config"
import { buildStoreRegistry, resolveStore, StoreConfig, StoreId } from "@/lib/stores/registry"
import {
  classifyFirstSegment,
  COUNTRY_COOKIE,
  COUNTRY_HEADER,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  resolveCountry,
  resolveLocale,
  stripFirstSegment,
} from "@/i18n/locales"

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

const ONE_YEAR = 60 * 60 * 24 * 365
const ONE_DAY = 60 * 60 * 24

/** Header interni per le pagine: lingua (next-intl) e paese (region). */
function withLocaleHeaders(request: NextRequest, locale: string, countryCode: string) {
  const headers = new Headers(request.headers)
  headers.set(LOCALE_HEADER, locale)
  headers.set(COUNTRY_HEADER, countryCode)
  return headers
}

/**
 * Middleware: negozio dall'host, lingua nell'URL, paese nel cookie.
 *
 * - /it/…, /de/…            → lingua valida: si serve la pagina
 * - /dk/…, /gb/… (vecchi URL con un paese che non è una lingua)
 *                           → si salva il paese e si reindirizza alla lingua
 * - /, /store, …            → si aggiunge la lingua (scelta salvata → paese → browser → predefinita)
 * Regole in src/i18n/locales.ts (testate). Vedi docs/12-multistore-multilingua.md.
 */
export async function middleware(request: NextRequest) {
  const store = resolveStore(request.headers.get("host"), STORES)

  if (!store) {
    return new NextResponse("Negozio non trovato", { status: 404 })
  }

  const { pathname, search, searchParams } = request.nextUrl
  const cartId = searchParams.get("cart_id")
  const checkoutStep = searchParams.get("step")
  const cartIdCookie = request.cookies.get("_medusa_cart_id")?.value
  const cacheIdCookie = request.cookies.get("_medusa_cache_id")?.value
  const cacheId = searchParams.get("_medusa_cache_id") ?? cacheIdCookie ?? crypto.randomUUID()

  const regionMap = await getRegionMap(store, cacheId)
  const countries = [...regionMap.keys()]
  const segment = classifyFirstSegment(pathname.split("/")[1], store.locales, countries)

  // Asset senza lingua (immagini, file): nessuna logica di lingua o paese.
  if (segment.kind === "none" && pathname.includes(".")) {
    return NextResponse.next()
  }

  const cookieCountry = request.cookies.get(COUNTRY_COOKIE)?.value
  const countryCode = resolveCountry({
    cookieCountry: segment.kind === "legacy-country" ? segment.countryCode : cookieCountry,
    available: countries,
    fallback: store.defaultCountry,
  })

  /** Cookie comuni: cache id e paese validato. */
  const finalize = (response: NextResponse) => {
    if (!cacheIdCookie) {
      response.cookies.set("_medusa_cache_id", cacheId, { maxAge: ONE_DAY })
    }
    if (cookieCountry !== countryCode) {
      response.cookies.set(COUNTRY_COOKIE, countryCode, { maxAge: ONE_YEAR, sameSite: "lax" })
    }
    return response
  }

  // Link con cart_id (es. ripresa del carrello): salva il carrello e va al passo indirizzo.
  const needsCartRedirect = Boolean(cartId && !cartIdCookie && !checkoutStep)

  if (segment.kind === "locale" && !needsCartRedirect) {
    const response = NextResponse.next({
      request: { headers: withLocaleHeaders(request, segment.locale, countryCode) },
    })
    if (request.cookies.get(LOCALE_COOKIE)?.value !== segment.locale) {
      response.cookies.set(LOCALE_COOKIE, segment.locale, { maxAge: ONE_YEAR, sameSite: "lax" })
    }
    return finalize(response)
  }

  const locale =
    segment.kind === "locale"
      ? segment.locale
      : resolveLocale({
          cookieLocale: request.cookies.get(LOCALE_COOKIE)?.value,
          countryCode: segment.kind === "legacy-country" ? segment.countryCode : cookieCountry,
          acceptLanguage: request.headers.get("accept-language"),
          allowed: store.locales,
          fallback: store.defaultLocale,
        })

  // "/" si serve direttamente nella lingua scelta: crawler e agenti senza cookie ricevono contenuto.
  if (pathname === "/" && !cartId) {
    return finalize(
      NextResponse.rewrite(new URL(`/${locale}`, request.url), {
        request: { headers: withLocaleHeaders(request, locale, countryCode) },
      })
    )
  }

  const rest =
    segment.kind === "locale"
      ? stripFirstSegment(pathname, segment.locale)
      : segment.kind === "legacy-country"
        ? stripFirstSegment(pathname, segment.countryCode)
        : pathname === "/"
          ? ""
          : pathname

  const target = new URL(`/${locale}${rest}${search}`, request.url)
  if (needsCartRedirect) {
    target.searchParams.set("step", "address")
  }

  const response = NextResponse.redirect(target, 307)
  if (needsCartRedirect && cartId) {
    response.cookies.set("_medusa_cart_id", cartId, { maxAge: ONE_DAY })
  }
  return finalize(response)
}

export const config = {
  // Runtime Node.js: legge le chiavi dei negozi dalle variabili d'ambiente a runtime.
  runtime: "nodejs",
  matcher: [
    "/((?!api|ucp|buy|_next/static|_next/image|favicon.ico|icon.svg|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
