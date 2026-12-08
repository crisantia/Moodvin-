"use client"

import type { LowestPrices } from "@/lib/data/price-history"
import { createContext, type ReactNode, useContext } from "react"

const LowestPricesContext = createContext<LowestPrices>({})

/** Prezzi più bassi dei 30 giorni (Omnibus) per variante, caricati dalla pagina prodotto sul server. */
export function LowestPricesProvider({ value, children }: { value: LowestPrices; children: ReactNode }) {
  return <LowestPricesContext.Provider value={value}>{children}</LowestPricesContext.Provider>
}

export const useLowestPrices = () => useContext(LowestPricesContext)
