import "server-only"

import { MEDUSA_BACKEND_URL } from "@/lib/config"
import Medusa from "@medusajs/js-sdk"
import { headers } from "next/headers"
import { cache } from "react"
import { buildStoreRegistry, resolveStore, StoreConfig, StoreId } from "./registry"

const STORES = buildStoreRegistry(process.env)

if (!STORES.length) {
  throw new Error(
    "Nessun negozio configurato: imposta STORE_B2C_PUBLISHABLE_KEY (vedi .env.template)."
  )
}

const DEFAULT_STORE = STORES[0]

/** Un client Medusa per negozio, creato alla prima richiesta e poi riusato. */
const clients = new Map<StoreId, Medusa>()

/**
 * Negozio della richiesta corrente, dedotto dall'host.
 * Fuori da una richiesta (es. generateStaticParams in build) usa il negozio predefinito.
 * `cache` lo calcola una sola volta per richiesta.
 */
export const getStoreContext = cache(async (): Promise<StoreConfig> => {
  try {
    const requestHeaders = await headers()
    const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host")
    return resolveStore(host, STORES) ?? DEFAULT_STORE
  } catch {
    return DEFAULT_STORE
  }
})

/** Client Medusa con la publishable key del negozio corrente. */
export const getSdk = async (): Promise<Medusa> => {
  const store = await getStoreContext()
  let client = clients.get(store.id)

  if (!client) {
    client = new Medusa({
      baseUrl: MEDUSA_BACKEND_URL,
      debug: process.env.NODE_ENV === "development",
      publishableKey: store.publishableKey,
    })
    clients.set(store.id, client)
  }

  return client
}
