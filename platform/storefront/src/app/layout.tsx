import { getStoreContext } from "@/lib/stores/context"
import { PublicStoreProvider } from "@/lib/stores/public-store"
import { getBaseURL } from "@/lib/util/env"
import { Toaster } from "@medusajs/ui"
import { Analytics } from "@vercel/analytics/next"
import { GeistSans } from "geist/font/sans"
import { Metadata } from "next"
import "@/styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const store = await getStoreContext()

  return (
    <html lang="en" data-mode="light" className={GeistSans.variable}>
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
      </head>
      <body>
        <PublicStoreProvider
          store={{ id: store.id, publishableKey: store.publishableKey }}
        >
          <main className="relative">{props.children}</main>
        </PublicStoreProvider>
        <Toaster className="z-[99999]" position="bottom-left" />
        <Analytics />
      </body>
    </html>
  )
}
