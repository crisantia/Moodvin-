import type { Access } from "payload"

/** Solo utenti del CMS (redattori). */
export const authenticated: Access = ({ req: { user } }) => Boolean(user)

/** Redattori: tutto. Pubblico (storefront): solo i contenuti pubblicati, mai le bozze. */
export const publishedOrAuthenticated: Access = ({ req: { user } }) =>
  user ? true : { _status: { equals: "published" } }

/** Solo amministratori (gestione utenti). */
export const adminOnly: Access = ({ req: { user } }) => (user as { role?: string } | null)?.role === "admin"

export const anyone: Access = () => true
