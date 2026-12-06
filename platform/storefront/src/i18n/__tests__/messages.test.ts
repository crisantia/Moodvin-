import { describe, expect, it } from "vitest"
import { LOCALES } from "../locales"
import { loadMessages, NAMESPACES, type Messages } from "../messages"

/**
 * Controllo delle traduzioni: per ogni area, tutte le lingue devono avere le
 * stesse chiavi dell'italiano (lingua di riferimento), nessun testo vuoto e gli
 * stessi segnaposto ({count}, {name}…), altrimenti next-intl va in errore.
 */
const flatten = (value: unknown, prefix = ""): Record<string, string> =>
  Object.entries(value as Record<string, unknown>).reduce<Record<string, string>>((acc, [key, val]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof val === "object" && val !== null
      ? { ...acc, ...flatten(val, path) }
      : { ...acc, [path]: String(val) }
  }, {})

/** Segnaposto di primo livello di un messaggio ICU, es. {count} in "{count, plural, …}". */
const placeholders = (text: string) =>
  [...new Set([...text.matchAll(/\{\s*(\w+)\s*[,}]/g)].map((m) => m[1]))].filter((p) => p !== "other" && p !== "one").sort()

let cache: Promise<Record<string, Messages>> | undefined
const getAll = () =>
  (cache ??= Promise.all(LOCALES.map(async (l) => [l, await loadMessages(l)] as const)).then(
    (entries) => Object.fromEntries(entries) as Record<string, Messages>
  ))

describe.each([...NAMESPACES])("traduzioni · %s", (ns) => {
  it.each(LOCALES.filter((l) => l !== "it"))("%s ha le stesse chiavi dell'italiano", async (locale) => {
    const all = await getAll()
    const reference = flatten(all.it[ns])
    const keys = Object.keys(flatten(all[locale][ns]))
    const missing = Object.keys(reference).filter((k) => !keys.includes(k))
    const extra = keys.filter((k) => !(k in reference))
    expect({ missing, extra }).toEqual({ missing: [], extra: [] })
  })

  it.each([...LOCALES])("%s non ha testi vuoti", async (locale) => {
    const all = await getAll()
    const empty = Object.entries(flatten(all[locale][ns]))
      .filter(([, text]) => !text.trim())
      .map(([key]) => key)
    expect(empty).toEqual([])
  })

  it.each(LOCALES.filter((l) => l !== "it"))("%s usa gli stessi segnaposto", async (locale) => {
    const all = await getAll()
    const reference = flatten(all.it[ns])
    const target = flatten(all[locale][ns])
    const diff = Object.entries(reference)
      .filter(([key, text]) => key in target && placeholders(text).join() !== placeholders(target[key]).join())
      .map(([key]) => key)
    expect(diff).toEqual([])
  })
})
