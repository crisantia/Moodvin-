import type { StoreId } from "./constants"

/**
 * Regola "più specifico vince" (come gli ambiti di Magento): un contenuto per
 * un solo negozio prevale su quello per tutti i negozi. Due contenuti con la
 * stessa chiave (es. slug "home") e gli stessi negozi sarebbero ambigui: vietato.
 */
export const sameStoreSet = (a: readonly string[], b: readonly string[]) => {
  const sa = new Set(a)
  const sb = new Set(b)
  return sa.size === sb.size && [...sa].every((s) => sb.has(s))
}

export const storeConflictMessage = (key: string, stores: readonly StoreId[]) =>
  `Esiste già un contenuto "${key}" per gli stessi negozi (${stores.join(", ")}). ` +
  `Modifica quello, oppure scegli negozi diversi: il contenuto per un solo negozio prevale su quello per tutti.`

/** Date di visibilità coerenti: fine dopo l'inizio. */
export const validateWindow = (from?: string | null, until?: string | null): true | string => {
  if (!from || !until) return true
  return new Date(until).getTime() > new Date(from).getTime() ? true : "La fine deve essere dopo l'inizio"
}
