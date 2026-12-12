import { DEFAULT_LOCALE } from "../lib/constants"

/**
 * Testo tradotto obbligatorio solo in italiano (lingua di riserva): le altre
 * lingue si traducono quando si vuole, e intanto il negozio mostra l'italiano.
 * Con `required: true` Payload lo pretenderebbe in tutte e 5 le lingue a ogni
 * pubblicazione, impedendo di tradurre un po' alla volta.
 */
export const isRequiredHere = (value: unknown, locale: string | undefined): true | string => {
  const empty = value === null || value === undefined || (typeof value === "string" && value.trim() === "")
  if (!empty) return true
  return (locale ?? DEFAULT_LOCALE) === DEFAULT_LOCALE ? "Obbligatorio in italiano (le altre lingue usano l'italiano se vuote)" : true
}

export const requiredInDefaultLocale = (value: unknown, { req }: { req: { locale?: string | null } }) =>
  isRequiredHere(value, req.locale ?? undefined)

/** true se l'albero Lexical contiene almeno un nodo di testo non vuoto. */
export const lexicalHasText = (node: unknown): boolean => {
  if (!node || typeof node !== "object") return false
  const n = node as { text?: unknown; children?: unknown; root?: unknown }
  if (typeof n.text === "string" && n.text.trim() !== "") return true
  if (n.root) return lexicalHasText(n.root)
  return Array.isArray(n.children) && n.children.some(lexicalHasText)
}

export const requiredRichTextInDefaultLocale = (value: unknown, { req }: { req: { locale?: string | null } }) =>
  isRequiredHere(lexicalHasText(value) ? "x" : "", req.locale ?? undefined)
