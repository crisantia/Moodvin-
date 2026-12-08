/**
 * Prezzo di vendita dei prodotti CJ (pattern Strategy: la regola è un dato,
 * si cambia senza toccare il codice di importazione).
 *
 * I prezzi EUR del negozio sono IVA inclusa (setup-store), quindi il risultato è
 * il prezzo lordo che vede il cliente. Il margine minimo garantisce che, tolta
 * l'IVA, resti almeno `minMarginEur` sopra il costo d'acquisto.
 */
export type PricingRule = {
  /** Prezzo lordo = costo in EUR × multiplier (es. 2.5). */
  multiplier: number
  /** Guadagno minimo in EUR per pezzo, IVA esclusa. */
  minMarginEur: number
  /** Cambio USD → EUR (CJ fattura in dollari). */
  usdToEur: number
  /** Aliquota IVA dei prezzi lordi (0.22 in Italia). */
  vatRate: number
  /** Finale del prezzo: 0.99 → 19,99 €; 0.9 → 19,90 €; 0 → arrotondato all'euro. */
  ending: 0.99 | 0.9 | 0
}

export const DEFAULT_PRICING_RULE: PricingRule = {
  multiplier: 2.5,
  minMarginEur: 5,
  usdToEur: 0.92,
  vatRate: 0.22,
  ending: 0.99,
}

const cents = (value: number) => Math.round(value * 100) / 100

/** Arrotonda per eccesso al finale scelto: 23,40 → 23,99; 23,99 → 23,99. */
export const roundUpToEnding = (value: number, ending: PricingRule["ending"]): number => {
  if (ending === 0) return Math.ceil(cents(value))
  const whole = Math.ceil(cents(value - ending))
  return cents(Math.max(whole, 0) + ending)
}

export const retailPriceEur = (costUsd: number, rule: PricingRule = DEFAULT_PRICING_RULE): number => {
  if (!(costUsd >= 0) || !Number.isFinite(costUsd)) {
    throw new Error(`Costo CJ non valido: ${costUsd}`)
  }
  const costEur = costUsd * rule.usdToEur
  const byMultiplier = costEur * rule.multiplier
  const minimumGross = (costEur + rule.minMarginEur) * (1 + rule.vatRate)
  return roundUpToEnding(Math.max(byMultiplier, minimumGross), rule.ending)
}

/** Margine reale per pezzo (IVA esclusa), utile nell'Admin per controllare la regola. */
export const marginEur = (priceGrossEur: number, costUsd: number, rule: PricingRule = DEFAULT_PRICING_RULE): number =>
  cents(priceGrossEur / (1 + rule.vatRate) - costUsd * rule.usdToEur)

/** Legge la regola dalle variabili d'ambiente CJ_PRICE_* (valori assenti → predefiniti). */
export const pricingRuleFromEnv = (env: Record<string, string | undefined>): PricingRule => {
  const num = (key: string, fallback: number) => {
    const value = Number(env[key])
    return env[key] !== undefined && Number.isFinite(value) ? value : fallback
  }
  const ending = num("CJ_PRICE_ENDING", DEFAULT_PRICING_RULE.ending)
  return {
    multiplier: num("CJ_PRICE_MULTIPLIER", DEFAULT_PRICING_RULE.multiplier),
    minMarginEur: num("CJ_PRICE_MIN_MARGIN_EUR", DEFAULT_PRICING_RULE.minMarginEur),
    usdToEur: num("CJ_USD_TO_EUR", DEFAULT_PRICING_RULE.usdToEur),
    vatRate: num("CJ_PRICE_VAT_RATE", DEFAULT_PRICING_RULE.vatRate),
    ending: ending === 0.9 || ending === 0 ? ending : 0.99,
  }
}

// ---------------------------------------------------------------------------
// Regole complete (modificabili dall'Admin): costo atterrato, fasce, commissioni.
// File senza dipendenze: lo usano backend, workflow e Admin (calcolo dal vivo).
// ---------------------------------------------------------------------------

/** Fascia di costo: fino a max_cost_eur (null = oltre l'ultima) si moltiplica per multiplier. */
export type PricingTier = { max_cost_eur: number | null; multiplier: number }

export type PricingSettings = {
  tiers: PricingTier[]
  /** Guadagno minimo per pezzo, IVA e commissioni escluse. */
  min_margin_eur: number
  ending: 0.99 | 0.9 | 0
  usd_to_eur: number
  /** Aliquota IVA dei prezzi lordi (0.22 = 22%). */
  vat_rate: number
  /** Commissione del pagamento (Stripe/PayPal): percentuale sul lordo + fisso. */
  payment_fee_percent: number
  payment_fee_fixed_eur: number
  /** true: il prezzo copre anche la spedizione CJ ("spedizione gratuita"). */
  include_shipping_in_price: boolean
  /** Sconto del canale aziende (B2B) sul prezzo B2C, in percentuale (0 = stesso prezzo). */
  b2b_discount_percent: number
}

export const DEFAULT_PRICING_TIERS: PricingTier[] = [
  { max_cost_eur: 10, multiplier: 3.5 },
  { max_cost_eur: 30, multiplier: 2.5 },
  { max_cost_eur: 80, multiplier: 2 },
  { max_cost_eur: null, multiplier: 1.6 },
]

export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  tiers: DEFAULT_PRICING_TIERS,
  min_margin_eur: DEFAULT_PRICING_RULE.minMarginEur,
  ending: DEFAULT_PRICING_RULE.ending,
  usd_to_eur: DEFAULT_PRICING_RULE.usdToEur,
  vat_rate: DEFAULT_PRICING_RULE.vatRate,
  payment_fee_percent: 2.5,
  payment_fee_fixed_eur: 0.25,
  include_shipping_in_price: true,
  b2b_discount_percent: 0,
}

const finiteOr = (value: unknown, fallback: number, min = 0, max = Number.POSITIVE_INFINITY): number => {
  const n = Number(value)
  return value !== null && value !== undefined && value !== "" && Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback
}

/**
 * Regole complete e coerenti da dati parziali (Admin, database, .env):
 * valori mancanti o fuori scala → predefiniti; fasce ordinate per costo, l'ultima
 * senza limite. Mai un'eccezione: un dato sbagliato non deve bloccare i prezzi.
 */
export const normalizePricingSettings = (
  input: Partial<PricingSettings> | null | undefined,
  base: PricingSettings = DEFAULT_PRICING_SETTINGS
): PricingSettings => {
  const i = input ?? {}
  const tiers = (Array.isArray(i.tiers) ? i.tiers : base.tiers)
    .map((t) => ({
      max_cost_eur: t?.max_cost_eur === null || t?.max_cost_eur === undefined || (t.max_cost_eur as unknown) === "" ? null : finiteOr(t.max_cost_eur, 0, 0),
      multiplier: finiteOr(t?.multiplier, 0, 0, 100),
    }))
    .filter((t) => t.multiplier > 0)
    .sort((a, b) => (a.max_cost_eur ?? Infinity) - (b.max_cost_eur ?? Infinity))
  const ending = Number(i.ending ?? base.ending)
  return {
    tiers: tiers.length ? tiers : base.tiers,
    min_margin_eur: finiteOr(i.min_margin_eur, base.min_margin_eur, 0, 10000),
    ending: ending === 0.9 || ending === 0 ? ending : 0.99,
    usd_to_eur: finiteOr(i.usd_to_eur, base.usd_to_eur, 0.01, 100),
    vat_rate: finiteOr(i.vat_rate, base.vat_rate, 0, 1),
    payment_fee_percent: finiteOr(i.payment_fee_percent, base.payment_fee_percent, 0, 50),
    payment_fee_fixed_eur: finiteOr(i.payment_fee_fixed_eur, base.payment_fee_fixed_eur, 0, 100),
    include_shipping_in_price: typeof i.include_shipping_in_price === "boolean" ? i.include_shipping_in_price : base.include_shipping_in_price,
    b2b_discount_percent: finiteOr(i.b2b_discount_percent, base.b2b_discount_percent ?? 0, 0, 90),
  }
}

/**
 * Regole dalle variabili CJ_PRICE_* (ripiego quando nell'Admin non è salvato nulla).
 * Se CJ_PRICE_MULTIPLIER è impostato si usa un moltiplicatore unico (comportamento storico).
 */
export const pricingSettingsFromEnv = (env: Record<string, string | undefined>): PricingSettings => {
  const rule = pricingRuleFromEnv(env)
  return normalizePricingSettings({
    tiers: env.CJ_PRICE_MULTIPLIER !== undefined && env.CJ_PRICE_MULTIPLIER !== "" ? [{ max_cost_eur: null, multiplier: rule.multiplier }] : DEFAULT_PRICING_TIERS,
    min_margin_eur: rule.minMarginEur,
    ending: rule.ending,
    usd_to_eur: rule.usdToEur,
    vat_rate: rule.vatRate,
    payment_fee_percent: env.CJ_PAYMENT_FEE_PERCENT !== undefined ? Number(env.CJ_PAYMENT_FEE_PERCENT) : undefined,
    payment_fee_fixed_eur: env.CJ_PAYMENT_FEE_FIXED_EUR !== undefined ? Number(env.CJ_PAYMENT_FEE_FIXED_EUR) : undefined,
  })
}

/** Moltiplicatore della fascia in cui cade il costo (in euro). */
export const tierMultiplier = (costEur: number, tiers: PricingTier[]): number => {
  const tier = tiers.find((t) => t.max_cost_eur === null || costEur <= t.max_cost_eur) ?? tiers[tiers.length - 1]
  return tier?.multiplier ?? DEFAULT_PRICING_RULE.multiplier
}

/** Costo per pezzo in euro: prodotto CJ + spedizione CJ (se il prezzo la include). */
export const landedCostEur = (costUsd: number, shippingUsd: number | null | undefined, s: PricingSettings): number =>
  cents(costUsd * s.usd_to_eur + (s.include_shipping_in_price ? Math.max(shippingUsd ?? 0, 0) * s.usd_to_eur : 0))

/** Commissione del pagamento su un prezzo lordo. */
export const paymentFeeEur = (priceGross: number, s: PricingSettings): number =>
  cents(priceGross * (s.payment_fee_percent / 100) + s.payment_fee_fixed_eur)

/**
 * Prezzo lordo dalla regola: costo atterrato × moltiplicatore della fascia,
 * mai sotto il prezzo che garantisce il margine minimo (al netto di IVA e
 * commissioni), arrotondato per eccesso al finale scelto.
 */
export const retailPriceFromRule = (costUsd: number, shippingUsd: number | null | undefined, s: PricingSettings): number => {
  if (!(costUsd >= 0) || !Number.isFinite(costUsd)) {
    throw new Error(`Costo CJ non valido: ${costUsd}`)
  }
  const landed = landedCostEur(costUsd, shippingUsd, s)
  const byTier = landed * tierMultiplier(landed, s.tiers)
  return roundUpToEnding(Math.max(byTier, minimumGrossEur(costUsd, shippingUsd, s) ?? byTier), s.ending)
}

/**
 * Prezzo lordo minimo che lascia il margine minimo al netto di IVA e commissioni:
 * P/(1+iva) − costo − (P·f + fisso) ≥ margine  →  P ≥ (margine + costo + fisso) / (1/(1+iva) − f).
 * null se le commissioni rendono impossibile qualsiasi margine.
 */
export const minimumGrossEur = (costUsd: number, shippingUsd: number | null | undefined, s: PricingSettings): number | null => {
  const netShare = 1 / (1 + s.vat_rate) - s.payment_fee_percent / 100
  if (!(netShare > 0)) return null
  return (s.min_margin_eur + landedCostEur(costUsd, shippingUsd, s) + s.payment_fee_fixed_eur) / netShare
}

export type MarginBreakdown = {
  /** Incasso al netto dell'IVA. */
  net_revenue: number
  cost_eur: number
  shipping_eur: number
  fees_eur: number
  /** Guadagno per pezzo: incasso netto − prodotto − spedizione inclusa − commissioni. */
  margin_eur: number
  /** Margine sull'incasso netto, in percentuale. */
  margin_percent: number
  below_cost: boolean
  below_min_margin: boolean
}

export const marginBreakdown = (
  priceGross: number,
  costUsd: number,
  shippingUsd: number | null | undefined,
  s: PricingSettings
): MarginBreakdown => {
  const netRevenue = cents(priceGross / (1 + s.vat_rate))
  const costEur = cents(costUsd * s.usd_to_eur)
  const shippingEur = s.include_shipping_in_price ? cents(Math.max(shippingUsd ?? 0, 0) * s.usd_to_eur) : 0
  const fees = paymentFeeEur(priceGross, s)
  const margin = cents(netRevenue - costEur - shippingEur - fees)
  return {
    net_revenue: netRevenue,
    cost_eur: costEur,
    shipping_eur: shippingEur,
    fees_eur: fees,
    margin_eur: margin,
    margin_percent: netRevenue > 0 ? Math.round((margin / netRevenue) * 1000) / 10 : 0,
    below_cost: margin < 0,
    below_min_margin: margin < s.min_margin_eur,
  }
}

// ---------------------------------------------------------------------------
// Regole per categoria e canale B2B.
// ---------------------------------------------------------------------------

/** Sovrascrittura parziale della regola globale per una categoria (e le sue sottocategorie). */
export type CategoryRuleOverride = {
  /** Moltiplicatore unico al posto delle fasce globali. */
  multiplier?: number | null
  min_margin_eur?: number | null
  ending?: 0.99 | 0.9 | 0 | null
  b2b_discount_percent?: number | null
}

export type CategoryPricingRule = { category_id: string; settings: CategoryRuleOverride; active: boolean }
export type CategoryNode = { id: string; parent_category_id: string | null }

/** Regola globale con la sovrascrittura della categoria (i campi vuoti restano globali). */
export const applyCategoryOverride = (global: PricingSettings, o: CategoryRuleOverride | null | undefined): PricingSettings => {
  if (!o) return global
  const has = (v: unknown) => v !== null && v !== undefined && Number.isFinite(Number(v))
  return normalizePricingSettings(
    {
      ...global,
      ...(has(o.multiplier) && Number(o.multiplier) > 0 ? { tiers: [{ max_cost_eur: null, multiplier: Number(o.multiplier) }] } : {}),
      ...(has(o.min_margin_eur) ? { min_margin_eur: Number(o.min_margin_eur) } : {}),
      ...(has(o.ending) ? { ending: Number(o.ending) as PricingSettings["ending"] } : {}),
      ...(has(o.b2b_discount_percent) ? { b2b_discount_percent: Number(o.b2b_discount_percent) } : {}),
    },
    global
  )
}

export type ResolvedCategoryRule = {
  /** Categoria che possiede la regola (la categoria del prodotto o un suo antenato). */
  category_id: string
  /** Categoria del prodotto da cui si è risaliti. */
  from_category_id: string
  settings: PricingSettings
}

/**
 * Regola di categoria per un prodotto. Per ogni categoria del prodotto si risale
 * la catena dei padri: vince l'antenato più vicino con una regola attiva.
 * Se il prodotto ha più categorie con una regola, la scelta è deterministica:
 * 1. la categoria del prodotto più profonda (la più specifica);
 * 2. a parità, il margine minimo più alto (scelta prudente: non si vende mai
 *    sotto il margine richiesto da nessuna delle categorie);
 * 3. a parità, l'id di categoria della regola in ordine alfabetico.
 */
export const resolveCategoryRule = (
  productCategoryIds: string[],
  categories: CategoryNode[],
  rules: CategoryPricingRule[],
  global: PricingSettings
): ResolvedCategoryRule | null => {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const active = new Map(rules.filter((r) => r.active).map((r) => [r.category_id, r]))
  if (!active.size) return null

  const chain = (id: string): string[] => {
    const out: string[] = []
    const seen = new Set<string>()
    for (let cur: string | null = id; cur && !seen.has(cur); cur = byId.get(cur)?.parent_category_id ?? null) {
      seen.add(cur)
      out.push(cur)
    }
    return out
  }

  const candidates = [...new Set(productCategoryIds)].flatMap((id) => {
    const path = chain(id)
    const owner = path.find((c) => active.has(c))
    if (!owner) return []
    return [{ depth: path.length, category_id: owner, from_category_id: id, settings: applyCategoryOverride(global, active.get(owner)!.settings) }]
  })

  candidates.sort(
    (a, b) =>
      b.depth - a.depth ||
      b.settings.min_margin_eur - a.settings.min_margin_eur ||
      a.category_id.localeCompare(b.category_id)
  )
  const best = candidates[0]
  return best ? { category_id: best.category_id, from_category_id: best.from_category_id, settings: best.settings } : null
}

export type PriceSource = "manual" | "global" | `category:${string}`

export type ResolvedVariantPrice = { price: number; source: PriceSource; settings: PricingSettings }

/**
 * Prezzo B2C di una variante secondo la gerarchia:
 * prezzo manuale > regola di categoria > regola globale.
 * `settings` sono le regole effettive (servono per margini e prezzo B2B).
 */
export const resolveVariantPrice = (
  variant: { cost_usd: number; shipping_usd: number | null | undefined; manual_price?: number | null; category_ids: string[] },
  ctx: { global: PricingSettings; categories: CategoryNode[]; rules: CategoryPricingRule[] }
): ResolvedVariantPrice => {
  const category = resolveCategoryRule(variant.category_ids, ctx.categories, ctx.rules, ctx.global)
  const settings = category?.settings ?? ctx.global
  if (variant.manual_price != null && variant.manual_price > 0) {
    return { price: variant.manual_price, source: "manual", settings }
  }
  return {
    price: retailPriceFromRule(variant.cost_usd, variant.shipping_usd, settings),
    source: category ? `category:${category.category_id}` : "global",
    settings,
  }
}

/**
 * Prezzo B2B (lordo, come gli altri prezzi EUR) dal prezzo B2C: sconto in
 * percentuale, mai sotto il prezzo che garantisce il margine minimo (pavimento
 * sul costo atterrato) e mai sopra il prezzo B2C. Arrotondato al centesimo per
 * eccesso.
 */
export const b2bPriceFromB2c = (b2cPrice: number, costUsd: number, shippingUsd: number | null | undefined, s: PricingSettings): number => {
  const discounted = b2cPrice * (1 - s.b2b_discount_percent / 100)
  const floor = minimumGrossEur(costUsd, shippingUsd, s) ?? b2cPrice
  return Math.min(b2cPrice, Math.ceil(cents(Math.max(discounted, floor)) * 100 - 1e-6) / 100)
}
