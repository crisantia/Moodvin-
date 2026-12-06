/**
 * Chi può andare alla cassa. Funzioni pure, testate in __tests__/access.test.ts.
 * - Privati (B2C): anche come ospite, senza registrazione (meno carrelli abbandonati).
 * - Aziende (B2B): solo con login, perché servono azienda, listini, limiti di spesa e approvazioni.
 */

export const requiresLoginToCheckout = (storeId: string): boolean => storeId === "b2b"

export type CheckoutEntry = { href: string; needsLogin: boolean }

/** Dove porta il pulsante "Vai alla cassa" di carrello e riepilogo. */
export const checkoutEntry = ({
  storeId,
  loggedIn,
  checkoutPath,
}: {
  storeId: string
  loggedIn: boolean
  checkoutPath: string
}): CheckoutEntry =>
  requiresLoginToCheckout(storeId) && !loggedIn
    ? { href: "/account", needsLogin: true }
    : { href: checkoutPath, needsLogin: false }
