import type { CjInventory } from "../../modules/cj-dropshipping/lib/types"

/**
 * Da dove partirebbe la merce di un prodotto CJ (funzione pura, testata in
 * __tests__/cj-warehouse-origin.unit.spec.ts). Usata dall'Admin per mostrare il
 * paese di partenza sulle schede del catalogo, prima di importare.
 */

export type CjWarehouse = { country_code: string; stock: number }

/** Paesi UE: niente dogana verso l'Italia, consegna breve. */
const EU = new Set([
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU",
  "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
])

const COUNTRY_NAMES: Record<string, string> = {
  CN: "Cina", US: "USA", GB: "Regno Unito", TH: "Thailandia", AU: "Australia", CA: "Canada",
  MX: "Messico", BR: "Brasile", JP: "Giappone", ID: "Indonesia", VN: "Vietnam",
  AT: "Austria", BE: "Belgio", BG: "Bulgaria", CY: "Cipro", CZ: "Rep. Ceca", DE: "Germania",
  DK: "Danimarca", EE: "Estonia", ES: "Spagna", FI: "Finlandia", FR: "Francia", GR: "Grecia",
  HR: "Croazia", HU: "Ungheria", IE: "Irlanda", IT: "Italia", LT: "Lituania", LU: "Lussemburgo",
  LV: "Lettonia", MT: "Malta", NL: "Paesi Bassi", PL: "Polonia", PT: "Portogallo", RO: "Romania",
  SE: "Svezia", SI: "Slovenia", SK: "Slovacchia",
}

export const countryName = (code: string): string => COUNTRY_NAMES[code.toUpperCase()] ?? code.toUpperCase()

/** Bandiera emoji dal codice ISO a due lettere ("CN" → 🇨🇳). */
export const countryFlag = (code: string): string =>
  /^[A-Za-z]{2}$/.test(code)
    ? String.fromCodePoint(...code.toUpperCase().split("").map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
    : ""

export const isEu = (code: string): boolean => EU.has(code.toUpperCase())

/** Giacenze per paese sommando le varianti; solo i magazzini con merce, dal più fornito. */
export const summarizeWarehouses = (byVariant: Record<string, CjInventory[] | null | undefined>): CjWarehouse[] => {
  const totals = new Map<string, number>()
  for (const rows of Object.values(byVariant)) {
    for (const row of rows ?? []) {
      const code = row.countryCode?.trim().toUpperCase()
      const stock = Number(row.totalInventory ?? 0)
      if (!code || !Number.isFinite(stock) || stock <= 0) continue
      totals.set(code, (totals.get(code) ?? 0) + stock)
    }
  }
  return [...totals.entries()]
    .map(([country_code, stock]) => ({ country_code, stock }))
    .sort((a, b) => b.stock - a.stock || a.country_code.localeCompare(b.country_code))
}

/**
 * Il magazzino da cui partirebbe la merce verso `destination`: lo stesso paese,
 * poi un paese UE, poi il più fornito. null se nessun magazzino ha merce.
 */
export const shipsFrom = (warehouses: CjWarehouse[], destination = "IT"): string | null => {
  const dest = destination.toUpperCase()
  const withStock = warehouses.filter((w) => w.stock > 0)
  return (
    withStock.find((w) => w.country_code === dest)?.country_code ??
    withStock.find((w) => isEu(w.country_code))?.country_code ??
    withStock[0]?.country_code ??
    null
  )
}

/** Consegna indicativa verso l'Italia (tempi tipici dei corrieri CJ, non garantiti). */
export const deliveryEstimate = (code: string): string => {
  const c = code.toUpperCase()
  if (c === "IT") return "2–5 giorni"
  if (isEu(c)) return "3–7 giorni, senza dogana"
  if (c === "CN") return "10–20 giorni"
  return "7–15 giorni, con dogana"
}
