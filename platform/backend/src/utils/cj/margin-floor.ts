/**
 * Protezione del margine sui prodotti CJ (funzioni pure, testate in
 * __tests__/cj-margin-floor.unit.spec.ts).
 *
 * In Medusa listini saldi, promozioni automatiche e codici sconto si sommano
 * senza esclusività: su prodotti con pochi euro di margine la somma può portare
 * sotto costo. Qui si calcola il "prezzo pavimento" per pezzo (stessa formula di
 * minimumGrossEur in pricing.ts: costo atterrato + margine minimo, al netto di
 * IVA e commissioni) e quanto sconto può ancora reggere una riga del carrello.
 *
 * Base di prezzo della riga: se la riga è IVA inclusa (B2C, prezzi EUR del
 * negozio) tutti gli importi sono lordi; se non lo è (prezzi netti, modalità
 * B2B) sono netti. Le rettifiche (adjustments) possono avere una base diversa
 * dalla riga: si convertono con l'aliquota della riga.
 */
import { minimumGrossEur, type PricingSettings } from "./pricing"

const toCents = (v: number) => Math.round(v * 100)
const fromCents = (c: number) => c / 100

/**
 * Prezzo minimo per pezzo, IVA inclusa, che lascia il margine minimo.
 * `taxRate` è l'aliquota effettiva della riga (frazione, 0.22): con il reverse
 * charge B2B (aliquota 0) l'incasso netto coincide con il lordo e il pavimento
 * scende. null se le commissioni rendono impossibile qualsiasi margine.
 * Arrotondato al centesimo per eccesso (mai sotto il minimo).
 */
export const floorUnitGrossEur = (
  costUsd: number,
  shippingUsd: number | null | undefined,
  s: PricingSettings,
  taxRate: number = s.vat_rate
): number | null => {
  const min = minimumGrossEur(costUsd, shippingUsd, { ...s, vat_rate: Math.max(taxRate, 0) })
  if (min === null || !Number.isFinite(min)) return null
  return fromCents(Math.ceil(Math.round(min * 1e6) / 1e4))
}

export type LineAdjustment = {
  id: string
  /** Importo dello sconto sull'intera riga (tutte le quantità). */
  amount: number
  /** true: importo IVA inclusa. Mancante = stessa base della riga. */
  is_tax_inclusive?: boolean | null
  code?: string | null
}

export type MarginLineInput = {
  /** Prezzo unitario della riga (già quello del listino saldi, se attivo). */
  unit_price: number
  quantity: number
  /** true: unit_price IVA inclusa (B2C); false: netto (modalità B2B). */
  is_tax_inclusive: boolean
  /** Aliquota della riga come frazione (0.22). */
  tax_rate: number
  /** Pavimento lordo per pezzo (floorUnitGrossEur con la stessa aliquota); null = nessuno sconto ammesso. */
  floor_unit_gross: number | null
  adjustments: LineAdjustment[]
}

export type CappedAdjustment = { id: string; code: string | null; amount: number; capped_amount: number }

export type MarginCapResult = {
  /** Pavimento per pezzo nella base della riga (lordo o netto). */
  floor_unit: number | null
  /** Sconto massimo ammesso sulla riga, nella base della riga. */
  max_discount: number
  /** Sconto attuale (somma delle rettifiche) nella base della riga. */
  current_discount: number
  /** Sconto da togliere: current_discount − max_discount, mai negativo. */
  excess: number
  /** Il prezzo unitario da solo (es. listino saldi) è già sotto il pavimento. */
  price_below_floor: boolean
  /** Rettifiche con l'importo limitato (uguale all'originale se non serve limitare). */
  adjustments: CappedAdjustment[]
  capped: boolean
}

/** Fattore per portare un importo dalla base della rettifica a quella della riga. */
const toLineFactor = (adjInclusive: boolean, lineInclusive: boolean, rate: number) =>
  adjInclusive === lineInclusive ? 1 : lineInclusive ? 1 + rate : 1 / (1 + rate)

/**
 * Sconto massimo ammesso su una riga e rettifiche limitate.
 * Vincolo: unit_price × qty − Σ rettifiche ≥ pavimento × qty.
 * Se le rettifiche superano il massimo si riducono in proporzione (nessun
 * codice è privilegiato), arrotondando per difetto al centesimo: lo sconto
 * finale non supera mai il massimo. Idempotente: applicata a rettifiche già
 * limitate non cambia nulla.
 */
export const capLineDiscount = (line: MarginLineInput): MarginCapResult => {
  const rate = Math.max(line.tax_rate, 0)
  const qty = Math.max(Math.floor(line.quantity), 0)
  const floorUnit =
    line.floor_unit_gross === null ? null : line.is_tax_inclusive ? line.floor_unit_gross : line.floor_unit_gross / (1 + rate)

  // Centesimi nella base della riga; il pavimento netto si arrotonda per eccesso.
  const floorCents = floorUnit === null ? null : Math.ceil(Math.round(floorUnit * 1e6) / 1e4)
  const priceCents = toCents(line.unit_price)
  const maxCents = floorCents === null ? 0 : Math.max(0, (priceCents - floorCents) * qty)

  const items = line.adjustments.map((a) => {
    const factor = toLineFactor(a.is_tax_inclusive ?? line.is_tax_inclusive, line.is_tax_inclusive, rate)
    return { a, factor, lineCents: Math.max(0, Math.round(a.amount * factor * 100)) }
  })
  const currentCents = items.reduce((sum, i) => sum + i.lineCents, 0)
  const excessCents = Math.max(0, currentCents - maxCents)

  const capped: CappedAdjustment[] = items.map(({ a, factor, lineCents }) => {
    if (excessCents === 0) return { id: a.id, code: a.code ?? null, amount: a.amount, capped_amount: a.amount }
    // Quota proporzionale, poi ritorno alla base della rettifica (per difetto).
    const shareLine = currentCents > 0 ? Math.floor((lineCents * maxCents) / currentCents) : 0
    const back = Math.floor(Math.round((shareLine / factor) * 1e4) / 1e4)
    return { id: a.id, code: a.code ?? null, amount: a.amount, capped_amount: fromCents(Math.max(0, back)) }
  })

  return {
    floor_unit: floorCents === null ? null : fromCents(floorCents),
    max_discount: fromCents(maxCents),
    current_discount: fromCents(currentCents),
    excess: fromCents(excessCents),
    price_below_floor: floorCents === null ? false : priceCents < floorCents,
    adjustments: capped,
    capped: excessCents > 0,
  }
}

/** Dati salvati in metadata.margin_capped sulla riga del carrello (null = nessun limite applicato). */
export type MarginCappedMetadata = {
  floor_unit: number
  max_discount: number
  original_discount: number
  capped_discount: number
  codes: string[]
}

export const marginCappedMetadata = (r: MarginCapResult): MarginCappedMetadata | null =>
  r.capped
    ? {
        floor_unit: r.floor_unit ?? 0,
        max_discount: r.max_discount,
        original_discount: r.current_discount,
        capped_discount: Math.min(r.max_discount, r.current_discount),
        codes: [...new Set(r.adjustments.map((a) => a.code).filter((c): c is string => !!c))].sort(),
      }
    : null

// ---------------------------------------------------------------------------
// Stima "caso peggiore" di una promozione (avvisi nell'Admin).
// ---------------------------------------------------------------------------

export type PromotionShape = {
  type: "standard" | "buyget"
  target_type: "items" | "order" | "shipping_methods"
  value_type: "percentage" | "fixed"
  value: number
  /** Solo buyget: pezzi da comprare (buy_rules_min_quantity) e pezzi scontati (apply_to_quantity). */
  buy_min_quantity?: number | null
  apply_to_quantity?: number | null
  /** Solo buyget: il prodotto rientra anche tra quelli da comprare (es. 3x2 sullo stesso articolo). */
  in_buy_rules?: boolean
}

export type WorstCase = {
  /** Prezzo per pezzo più basso raggiungibile con questa promozione (stessa base del prezzo). */
  unit_price: number
  scenario: "percentage" | "fixed_single_unit" | "buyget_same_line" | "buyget_free_item"
}

/**
 * Prezzo per pezzo nel caso peggiore con una sola promozione, partendo dal
 * prezzo effettivo (il più basso tra base e listini saldi attivi). null se la
 * promozione non sconta gli articoli (es. spedizione).
 * - Percentuale: prezzo × (1 − v%).
 * - Importo fisso (each/across/ordine): carrello con un solo pezzo, prezzo − v.
 * - Buy-get sullo stesso articolo (3x2): sconto medio sulla riga che contiene
 *   pezzi comprati e pezzi omaggio; articolo omaggio diverso: il pezzo omaggio.
 */
export const worstCaseUnitPrice = (p: PromotionShape, price: number): WorstCase | null => {
  if (p.target_type === "shipping_methods" || !(price > 0)) return null
  const value = Math.max(p.value, 0)
  const clamp = (v: number) => Math.max(0, fromCents(Math.floor(Math.round(v * 1e6) / 1e4)))

  if (p.type === "buyget") {
    const per = p.value_type === "percentage" ? (price * Math.min(value, 100)) / 100 : Math.min(value, price)
    const get = Math.max(p.apply_to_quantity ?? 1, 1)
    const buy = Math.max(p.buy_min_quantity ?? 1, 1)
    if (p.in_buy_rules) {
      return { unit_price: clamp(price - (get * per) / (buy + get)), scenario: "buyget_same_line" }
    }
    return { unit_price: clamp(price - per), scenario: "buyget_free_item" }
  }
  if (p.value_type === "percentage") {
    return { unit_price: clamp(price * (1 - Math.min(value, 100) / 100)), scenario: "percentage" }
  }
  return { unit_price: clamp(price - value), scenario: "fixed_single_unit" }
}

// ---------------------------------------------------------------------------
// Regole di destinazione delle promozioni (quali prodotti sono coinvolti).
// ---------------------------------------------------------------------------

export type PromotionRuleLike = {
  attribute: string
  operator: string
  values: string[]
}

export type ProductFacts = {
  product_id: string
  variant_id: string
  category_ids: string[]
  collection_id: string | null
  type_id: string | null
  tag_ids: string[]
}

/** Valori del prodotto per un attributo delle regole Medusa (null = attributo non riconosciuto). */
const factValues = (attribute: string, f: ProductFacts): string[] | null => {
  const a = attribute.replace(/^items\./, "")
  switch (a) {
    case "product.id":
    case "product_id":
      return [f.product_id]
    case "variant.id":
    case "variant_id":
      return [f.variant_id]
    case "product.categories.id":
    case "product_category.id":
      return f.category_ids
    case "product.collection_id":
    case "product.collection.id":
    case "product_collection.id":
      return f.collection_id ? [f.collection_id] : []
    case "product.type_id":
    case "product.type.id":
    case "product_type.id":
      return f.type_id ? [f.type_id] : []
    case "product.tags.id":
    case "product_tag.id":
      return f.tag_ids
    default:
      return null
  }
}

/**
 * true se il prodotto soddisfa tutte le regole (come fa Medusa). Un attributo
 * non riconosciuto conta come soddisfatto: per gli avvisi è meglio un falso
 * allarme che un rischio nascosto.
 */
export const matchesPromotionRules = (rules: PromotionRuleLike[], f: ProductFacts): boolean =>
  rules.every((r) => {
    const have = factValues(r.attribute, f)
    if (have === null) return true
    const hit = r.values.some((v) => have.includes(v))
    switch (r.operator) {
      case "in":
      case "eq":
        return hit
      case "ne":
      case "nin":
        return !hit
      default:
        return true
    }
  })
