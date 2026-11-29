"use client"

import { createContext, ReactNode, useContext } from "react"
import type { StoreId } from "./registry"

/**
 * Dati del negozio che possono arrivare nel browser: solo l'id e la
 * publishable key, che è pubblica per definizione. Il resto della
 * configurazione resta sul server.
 */
export type PublicStore = {
  id: StoreId
  publishableKey: string
}

const PublicStoreContext = createContext<PublicStore | null>(null)

export function PublicStoreProvider({
  store,
  children,
}: {
  store: PublicStore
  children: ReactNode
}) {
  return <PublicStoreContext.Provider value={store}>{children}</PublicStoreContext.Provider>
}

/** Negozio corrente lato browser. Va usato sotto `PublicStoreProvider` (layout radice). */
export function usePublicStore(): PublicStore {
  const store = useContext(PublicStoreContext)
  if (!store) {
    throw new Error("usePublicStore va usato dentro PublicStoreProvider")
  }
  return store
}
