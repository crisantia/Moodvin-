/**
 * Normalizzazione delle regole delle opzioni di spedizione.
 *
 * Il seed dello starter salvava `enabled_in_store` come '"true"' (stringa con le
 * virgolette dentro): il valore non corrisponde mai a "true" e Medusa nasconde
 * l'opzione nel negozio. Queste funzioni tolgono il livello di virgolette in più.
 */

export type ShippingOptionRuleValue = string | string[];

export type ShippingOptionRuleSnapshot = {
  attribute: string;
  operator: string;
  value: ShippingOptionRuleValue;
};

const DOUBLE_ENCODED_STRING = /^"(.*)"$/s;

const unwrapString = (value: string): string => {
  const match = DOUBLE_ENCODED_STRING.exec(value);
  return match ? match[1] : value;
};

/** Toglie le virgolette in più da un valore, anche dentro un array. */
export const normalizeRuleValue = (
  value: ShippingOptionRuleValue
): ShippingOptionRuleValue =>
  Array.isArray(value) ? value.map(unwrapString) : unwrapString(value);

/** Restituisce le regole normalizzate e se almeno una è cambiata. */
export const normalizeShippingOptionRules = (
  rules: ShippingOptionRuleSnapshot[]
): { changed: boolean; rules: ShippingOptionRuleSnapshot[] } => {
  const normalized = rules.map((rule) => ({
    ...rule,
    value: normalizeRuleValue(rule.value),
  }));

  const changed = normalized.some(
    (rule, index) =>
      JSON.stringify(rule.value) !== JSON.stringify(rules[index].value)
  );

  return { changed, rules: normalized };
};
