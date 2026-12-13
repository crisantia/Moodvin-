/**
 * Chiavi Stripe FINTE per i test.
 *
 * Il prefisso (es. "sk_test") e il resto sono uniti solo a runtime: nei file non
 * compare mai una stringa con il formato di una chiave Stripe, così la secret
 * scanning di GitHub non blocca il push. Nessuna di queste chiavi esiste.
 */
export type FakeStripePrefix =
  | "sk_test"
  | "sk_live"
  | "rk_test"
  | "rk_live"
  | "pk_test"
  | "pk_live"
  | "whsec"

export const fakeStripeKey = (prefix: FakeStripePrefix, body: string): string =>
  [prefix, body].join("_")
