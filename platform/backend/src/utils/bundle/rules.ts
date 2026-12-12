/**
 * Regole dei bundle (funzioni pure, testate in __tests__/bundle-rules.unit.spec.ts):
 * quando un bundle è valido da salvare e quando è attivo per il carrello.
 */
import type { BundleDiscountType } from "./pricing"

export const MIN_COMPANIONS = 1
export const MAX_COMPANIONS = 4
export const MAX_PERCENTAGE = 90
export const MAX_ITEM_QUANTITY = 20

export type BundleItemInput = {
  product_id: string
  variant_id?: string | null
  quantity?: number | null
  position?: number | null
  is_main?: boolean | null
}

export type BundleInput = {
  title: string
  active?: boolean
  discount_type: BundleDiscountType
  discount_value: number
  currency_code?: string | null
  starts_at?: Date | string | null
  ends_at?: Date | string | null
  items: BundleItemInput[]
}

export type NormalizedBundleItem = {
  product_id: string
  variant_id: string | null
  quantity: number
  position: number
  is_main: boolean
}

const toDate = (v: Date | string | null | undefined): Date | null => {
  if (v === null || v === undefined || v === "") return null
  const d = v instanceof Date ? v : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Errori di un bundle da salvare (vuoto = valido). Messaggi in italiano per l'Admin.
 * Regole: un solo articolo principale, da 1 a 4 abbinati, nessun articolo
 * ripetuto, sconto positivo (percentuale al massimo 90%), date in ordine.
 */
export const validateBundle = (b: BundleInput): string[] => {
  const errors: string[] = []
  if (!b.title?.trim()) errors.push("Il titolo è obbligatorio.")
  const mains = b.items.filter((i) => i.is_main)
  if (mains.length !== 1) errors.push("Serve esattamente un prodotto principale.")
  const companions = b.items.length - mains.length
  if (companions < MIN_COMPANIONS || companions > MAX_COMPANIONS) {
    errors.push(`Servono da ${MIN_COMPANIONS} a ${MAX_COMPANIONS} prodotti abbinati.`)
  }
  const keys = b.items.map((i) => `${i.product_id}:${i.variant_id ?? "*"}`)
  if (new Set(keys).size !== keys.length) errors.push("Lo stesso articolo compare due volte.")
  const products = new Set(b.items.map((i) => i.product_id))
  for (const p of products) {
    const same = b.items.filter((i) => i.product_id === p)
    if (same.length > 1 && same.some((i) => !i.variant_id)) {
      errors.push("Se un prodotto compare più volte, ogni riga deve indicare la variante.")
      break
    }
  }
  if (b.items.some((i) => !Number.isInteger(i.quantity ?? 1) || (i.quantity ?? 1) < 1 || (i.quantity ?? 1) > MAX_ITEM_QUANTITY)) {
    errors.push(`Quantità per articolo da 1 a ${MAX_ITEM_QUANTITY}.`)
  }
  if (!(b.discount_value > 0) || !Number.isFinite(b.discount_value)) {
    errors.push("Lo sconto deve essere maggiore di zero.")
  } else if (b.discount_type === "percentage" && b.discount_value > MAX_PERCENTAGE) {
    errors.push(`Lo sconto percentuale non può superare il ${MAX_PERCENTAGE}%.`)
  }
  const start = toDate(b.starts_at)
  const end = toDate(b.ends_at)
  if (start && end && end <= start) errors.push("La data di fine deve essere dopo quella di inizio.")
  return errors
}

/** Articoli ordinati e completi: principale per primo, poi per posizione. */
export const normalizeBundleItems = (items: BundleItemInput[]): NormalizedBundleItem[] =>
  items
    .map((i, idx) => ({
      product_id: i.product_id,
      variant_id: i.variant_id || null,
      quantity: Math.max(1, Math.floor(i.quantity ?? 1)),
      position: i.position ?? idx,
      is_main: !!i.is_main,
    }))
    .sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.position - b.position)
    .map((i, idx) => ({ ...i, position: idx }))

export type BundleLike = {
  active: boolean
  discount_type: BundleDiscountType
  currency_code?: string | null
  starts_at?: Date | string | null
  ends_at?: Date | string | null
  deleted_at?: Date | string | null
}

/** true se il bundle è attivo adesso: acceso, non cancellato, dentro le date (fine esclusa). */
export const isBundleLive = (b: BundleLike, now: Date = new Date()): boolean => {
  if (!b.active || b.deleted_at) return false
  const start = toDate(b.starts_at)
  const end = toDate(b.ends_at)
  if (start && now < start) return false
  if (end && now >= end) return false
  return true
}

/** Lo sconto fisso vale solo nella valuta del bundle; la percentuale in tutte. */
export const bundleAppliesToCurrency = (b: Pick<BundleLike, "discount_type" | "currency_code">, currency: string): boolean =>
  b.discount_type === "percentage" || (b.currency_code ?? "eur").toLowerCase() === currency.toLowerCase()

/** Stato da mostrare nell'Admin. */
export type BundleStatus = "active" | "inactive" | "scheduled" | "expired"

export const bundleStatus = (b: BundleLike, now: Date = new Date()): BundleStatus => {
  if (!b.active) return "inactive"
  const start = toDate(b.starts_at)
  const end = toDate(b.ends_at)
  if (end && now >= end) return "expired"
  if (start && now < start) return "scheduled"
  return "active"
}
