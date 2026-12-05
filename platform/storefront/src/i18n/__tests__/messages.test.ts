import { describe, expect, it } from "vitest"
import de from "../../../messages/de.json"
import en from "../../../messages/en.json"
import es from "../../../messages/es.json"
import fr from "../../../messages/fr.json"
import it_ from "../../../messages/it.json"
import { LOCALES } from "../locales"

/**
 * Controllo delle traduzioni: tutte le lingue devono avere le stesse chiavi
 * dell'italiano (lingua di riferimento) e nessun testo vuoto.
 */
const MESSAGES: Record<string, unknown> = { it: it_, en, fr, de, es }

const flatten = (value: unknown, prefix = ""): Record<string, string> =>
  Object.entries(value as Record<string, unknown>).reduce<Record<string, string>>((acc, [key, val]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof val === "object" && val !== null
      ? { ...acc, ...flatten(val, path) }
      : { ...acc, [path]: String(val) }
  }, {})

const reference = flatten(MESSAGES.it)

describe("traduzioni", () => {
  it("c'è un file per ogni lingua del negozio", () => {
    expect(Object.keys(MESSAGES).sort()).toEqual([...LOCALES].sort())
  })

  it.each(LOCALES.filter((l) => l !== "it"))("%s ha le stesse chiavi dell'italiano", (locale) => {
    const keys = Object.keys(flatten(MESSAGES[locale]))
    const missing = Object.keys(reference).filter((k) => !keys.includes(k))
    const extra = keys.filter((k) => !(k in reference))
    expect({ missing, extra }).toEqual({ missing: [], extra: [] })
  })

  it.each([...LOCALES])("%s non ha testi vuoti", (locale) => {
    const empty = Object.entries(flatten(MESSAGES[locale]))
      .filter(([, text]) => !text.trim())
      .map(([key]) => key)
    expect(empty).toEqual([])
  })
})
