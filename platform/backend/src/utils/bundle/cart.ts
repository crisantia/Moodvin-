/**
 * Sconto dei bundle nel carrello (funzioni pure, testate in
 * __tests__/bundle-cart.unit.spec.ts). L'hook sul ricalcolo del carrello
 * (src/workflows/hooks/bundle-cart-refresh.ts) legge carrello e bundle, chiama
 * planBundleAdjustments e applica solo la differenza.
 *
 * Le rettifiche del bundle hanno `code` nullo: così il ricalcolo delle
 * promozioni di Medusa non le cancella (docs/adr/0004-bundle.md).
 */
import { capLineDiscount } from "../cj/margin-floor"
import { computeBundlePricing, toCents, type BundleDiscountType } from "./pricing"
import { bundleAppliesToCurrency, isBundleLive } from "./rules"

/** Chiavi nei metadata delle righe e delle rettifiche. */
export const BUNDLE_ID_KEY = "bundle_id"
export const BUNDLE_GROUP_KEY = "bundle_group_id"
export const BUNDLE_ITEM_KEY = "bundle_item_id"
/** provider_id delle rettifiche bundle: a differenza dei metadata passa anche all'ordine. */
export const BUNDLE_PROVIDER_ID = "bundle"

export type CartAdjustmentLike = {
  id: string
  code?: string | null
  amount: number
  is_tax_inclusive?: boolean | null
  description?: string | null
  provider_id?: string | null
  metadata?: Record<string, unknown> | null
}

export type CartItemLike = {
  id: string
  variant_id?: string | null
  product_id?: string | null
  quantity: number
  unit_price: number
  is_tax_inclusive?: boolean | null
  /** Aliquota della riga come frazione (0.22). */
  tax_rate?: number | null
  metadata?: Record<string, unknown> | null
  adjustments?: CartAdjustmentLike[] | null
}

export type BundleForCart = {
  id: string
  title: string
  active: boolean
  discount_type: BundleDiscountType
  discount_value: number
  currency_code?: string | null
  starts_at?: Date | string | null
  ends_at?: Date | string | null
  deleted_at?: Date | string | null
  items: { id: string; product_id: string; variant_id?: string | null; quantity: number }[]
}

export type BundleAdjustmentToCreate = {
  item_id: string
  amount: number
  is_tax_inclusive: boolean
  code: null
  provider_id: typeof BUNDLE_PROVIDER_ID
  description: string
  metadata: { bundle_id: string; bundle_group_id: string; bundle_sets: number }
}

export type BundleGroupSummary = {
  bundle_group_id: string
  bundle_id: string
  sets: number
  discount: number
  capped: boolean
  /** Perché il gruppo non ha sconto (null = scontato). */
  reason: null | "bundle_missing" | "bundle_inactive" | "currency" | "incomplete" | "disabled"
}

export type BundleAdjustmentPlan = {
  to_create: BundleAdjustmentToCreate[]
  to_remove: string[]
  groups: BundleGroupSummary[]
  /** true se non serve scrivere nulla. */
  unchanged: boolean
}

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null)

/** Rettifica creata da un bundle (codice nullo + provider "bundle" o gruppo nei metadata). */
export const isBundleAdjustment = (a: CartAdjustmentLike): boolean =>
  !a.code && (a.provider_id === BUNDLE_PROVIDER_ID || !!str(a.metadata?.[BUNDLE_GROUP_KEY]))

export const bundleGroupOf = (item: Pick<CartItemLike, "metadata">): string | null => str(item.metadata?.[BUNDLE_GROUP_KEY])

/** La riga corrisponde all'articolo del bundle: stessa variante, o stesso prodotto se il bundle non la fissa. */
const lineMatchesItem = (line: CartItemLike, item: BundleForCart["items"][number]) =>
  item.variant_id ? line.variant_id === item.variant_id : line.product_id === item.product_id

export type PlanInput = {
  items: CartItemLike[]
  bundles: Map<string, BundleForCart>
  currency_code: string
  /** Interruttore generale bundles_enabled. */
  enabled: boolean
  /**
   * Pavimento lordo per pezzo delle varianti CJ (floorUnitGrossEur). Variante
   * assente = nessun pavimento (prodotto non CJ); valore null = nessuno sconto ammesso.
   */
  floors: Map<string, number | null>
  now?: Date
}

/** Sconto ancora ammesso su una riga, nella base della riga, considerando pavimento e altri sconti. */
export const lineRoom = (line: CartItemLike, floors: Map<string, number | null>, currency: string): number => {
  const others = (line.adjustments ?? []).filter((a) => !isBundleAdjustment(a))
  const hasFloor = !!line.variant_id && floors.has(line.variant_id)
  // I pavimenti CJ sono in euro: in un'altra valuta nessuno sconto sui prodotti CJ.
  const floor = hasFloor ? (currency.toLowerCase() === "eur" ? floors.get(line.variant_id!) ?? null : null) : 0
  const r = capLineDiscount({
    unit_price: line.unit_price,
    quantity: line.quantity,
    is_tax_inclusive: !!line.is_tax_inclusive,
    tax_rate: Math.max(line.tax_rate ?? 0, 0),
    floor_unit_gross: floor,
    adjustments: others.map((a) => ({ id: a.id, amount: a.amount, is_tax_inclusive: a.is_tax_inclusive, code: a.code ?? null })),
  })
  return Math.max(0, Math.round((r.max_discount - r.current_discount) * 100) / 100)
}

/**
 * Rettifiche desiderate per tutti i gruppi bundle del carrello e differenza con
 * quelle presenti. Ricalcolo sempre da zero: nessuno sconto perso o doppio.
 */
export const planBundleAdjustments = (input: PlanInput): BundleAdjustmentPlan => {
  const now = input.now ?? new Date()
  const groups = new Map<string, CartItemLike[]>()
  for (const line of input.items) {
    const g = bundleGroupOf(line)
    if (!g) continue
    groups.set(g, [...(groups.get(g) ?? []), line])
  }

  const desired: BundleAdjustmentToCreate[] = []
  const summaries: BundleGroupSummary[] = []

  for (const [groupId, lines] of groups) {
    const bundleId = str(lines[0].metadata?.[BUNDLE_ID_KEY]) ?? ""
    const bundle = input.bundles.get(bundleId)
    const summary = (reason: BundleGroupSummary["reason"], sets = 0, discount = 0, capped = false): BundleGroupSummary => ({
      bundle_group_id: groupId,
      bundle_id: bundleId,
      sets,
      discount,
      capped,
      reason,
    })
    if (!input.enabled) {
      summaries.push(summary("disabled"))
      continue
    }
    if (!bundle) {
      summaries.push(summary("bundle_missing"))
      continue
    }
    if (!isBundleLive(bundle, now)) {
      summaries.push(summary("bundle_inactive"))
      continue
    }
    if (!bundleAppliesToCurrency(bundle, input.currency_code)) {
      summaries.push(summary("currency"))
      continue
    }

    // Riga del carrello per ogni articolo del bundle.
    const matched = bundle.items.map((item) => ({
      item,
      line: lines.find((l) => str(l.metadata?.[BUNDLE_ITEM_KEY]) === item.id && lineMatchesItem(l, item)) ?? null,
    }))
    const sets = matched.every((m) => m.line)
      ? Math.min(...matched.map((m) => Math.floor(m.line!.quantity / Math.max(m.item.quantity, 1))))
      : 0
    if (!(sets > 0)) {
      summaries.push(summary("incomplete"))
      continue
    }

    const pricing = computeBundlePricing(
      matched.map(({ item, line }) => ({
        key: line!.id,
        unit_amount: line!.unit_price,
        quantity: Math.max(item.quantity, 1) * sets,
        max_discount: lineRoom(line!, input.floors, input.currency_code),
      })),
      { type: bundle.discount_type, value: Number(bundle.discount_value) },
      sets
    )
    for (const l of pricing.lines) {
      if (!(l.discount > 0)) continue
      const line = lines.find((x) => x.id === l.key)!
      desired.push({
        item_id: l.key,
        amount: l.discount,
        is_tax_inclusive: !!line.is_tax_inclusive,
        code: null,
        provider_id: BUNDLE_PROVIDER_ID,
        description: `Bundle: ${bundle.title}`,
        metadata: { bundle_id: bundle.id, bundle_group_id: groupId, bundle_sets: sets },
      })
    }
    summaries.push(summary(null, sets, pricing.discount, pricing.capped))
  }

  // Differenza con le rettifiche bundle presenti, riga per riga.
  const to_remove: string[] = []
  const to_create: BundleAdjustmentToCreate[] = []
  for (const line of input.items) {
    const existing = (line.adjustments ?? []).filter(isBundleAdjustment)
    const wanted = desired.filter((d) => d.item_id === line.id)
    const same =
      existing.length === wanted.length &&
      wanted.every((w, i) => {
        const e = existing[i]
        return (
          toCents(Number(e.amount)) === toCents(w.amount) &&
          !!e.is_tax_inclusive === w.is_tax_inclusive &&
          e.metadata?.[BUNDLE_GROUP_KEY] === w.metadata.bundle_group_id &&
          e.metadata?.bundle_sets === w.metadata.bundle_sets
        )
      })
    if (same) continue
    to_remove.push(...existing.map((e) => e.id))
    to_create.push(...wanted)
  }

  return { to_create, to_remove, groups: summaries, unchanged: !to_create.length && !to_remove.length }
}

/** Aliquota della riga (frazione) dalle tax line di Medusa (rate in percentuale). */
export const taxRateOf = (taxLines: { rate?: number | string | null }[] | null | undefined): number =>
  (taxLines ?? []).reduce((s, t) => s + (Number(t?.rate) || 0), 0) / 100
