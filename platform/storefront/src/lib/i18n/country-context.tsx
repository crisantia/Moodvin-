"use client"

import { createContext, ReactNode, useContext } from "react"

/**
 * Paese scelto ("Spedisci in") nei componenti del browser.
 * Il valore arriva dal layout radice (cookie validato dal middleware).
 */
const CountryContext = createContext<string | null>(null)

export function CountryProvider({ countryCode, children }: { countryCode: string; children: ReactNode }) {
  return <CountryContext.Provider value={countryCode}>{children}</CountryContext.Provider>
}

export function useCountryCode(): string {
  const countryCode = useContext(CountryContext)
  if (!countryCode) {
    throw new Error("useCountryCode va usato dentro CountryProvider")
  }
  return countryCode
}
