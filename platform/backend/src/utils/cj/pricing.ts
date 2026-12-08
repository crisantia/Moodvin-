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
