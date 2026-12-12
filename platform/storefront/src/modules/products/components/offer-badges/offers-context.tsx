"use client"

import type { ProductOffer } from "@/lib/products/offer-badges"
import { createContext, type ReactNode, useContext } from "react"

/** Offerte del prodotto e interruttore "offer_badges", caricati dalla pagina prodotto sul server. */
export type ProductOffersValue = { enabled: boolean; offers: ProductOffer[] }

const ProductOffersContext = createContext<ProductOffersValue>({ enabled: false, offers: [] })

export function ProductOffersProvider({ value, children }: { value: ProductOffersValue; children: ReactNode }) {
  return <ProductOffersContext.Provider value={value}>{children}</ProductOffersContext.Provider>
}

export const useProductOffers = () => useContext(ProductOffersContext)
