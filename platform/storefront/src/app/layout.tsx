import { LOCALE_TAGS } from "@/i18n/locales"
import { CountryProvider } from "@/lib/i18n/country-context"
import { getCountryCode } from "@/lib/i18n/server"
import { getStoreContext } from "@/lib/stores/context"
import { PublicStoreProvider } from "@/lib/stores/public-store"
import { getBaseURL } from "@/lib/util/env"
import { Toaster } from "@medusajs/ui"
import { Analytics } from "@vercel/analytics/next"
import { GeistSans } from "geist/font/sans"
import { Metadata } from "next"
import { NextIntlClientProvider } from "next-intl"
import { getLocale } from "next-intl/server"
import "@/styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const [store, locale, countryCode] = await Promise.all([
    getStoreContext(),
    getLocale(),
    getCountryCode(),
  ])

  return (
    <html
      lang={LOCALE_TAGS[locale as keyof typeof LOCALE_TAGS] ?? locale}
      data-mode="light"
      className={GeistSans.variable}
    >
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
      </head>
      <body>
        <NextIntlClientProvider>
          <PublicStoreProvider
            store={{ id: store.id, publishableKey: store.publishableKey }}
          >
            <CountryProvider countryCode={countryCode}>
              <main className="relative">{props.children}</main>
            </CountryProvider>
          </PublicStoreProvider>
        </NextIntlClientProvider>
        <Toaster className="z-[99999]" position="bottom-left" />
        <Analytics />
      </body>
    </html>
  )
}
