import type { CmsBlock, CmsMedia } from "./schema"

/**
 * Regole di scelta dei contenuti CMS, pure e testate (__tests__/resolve.test.ts).
 */

type Scoped = { stores: string[]; updatedAt?: string | null }

/**
 * Contenuto per il negozio corrente: "più specifico vince" (come gli ambiti di
 * Magento). Prima quelli con meno negozi (es. solo B2B), poi il più recente.
 */
export const pickForStore = <T extends Scoped>(docs: readonly T[], storeId: string): T | null => {
  const candidates = docs.filter((d) => d.stores.includes(storeId))
  candidates.sort(
    (a, b) =>
      a.stores.length - b.stores.length ||
      new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime()
  )
  return candidates[0] ?? null
}

/** Blocco visibile adesso, secondo le date facoltative "visibile dal / fino al". */
export const isBlockVisible = (block: Pick<CmsBlock, "visibleFrom" | "visibleUntil">, now: Date = new Date()) => {
  const t = now.getTime()
  const from = block.visibleFrom ? new Date(block.visibleFrom).getTime() : NaN
  const until = block.visibleUntil ? new Date(block.visibleUntil).getTime() : NaN
  if (!Number.isNaN(from) && t < from) return false
  if (!Number.isNaN(until) && t >= until) return false
  return true
}

export const visibleBlocks = (blocks: readonly CmsBlock[], now: Date = new Date()) =>
  blocks.filter((b) => isBlockVisible(b, now))

export type ResolvedLink = { kind: "internal"; href: string } | { kind: "external"; href: string } | null

/** Link dal CMS: interno ("/store", la lingua la aggiunge LocalizedClientLink) o esterno https. */
export const resolveLink = (href: string | null | undefined): ResolvedLink => {
  if (!href) return null
  if (/^\/(?!\/)/.test(href)) return { kind: "internal", href }
  if (/^https:\/\//.test(href)) return { kind: "external", href }
  return null
}

/** URL dell'immagine nella misura richiesta, con ripiego sull'originale. */
export const imageUrl = (media: CmsMedia | null | undefined, size: "mobile" | "tablet" | "desktop") =>
  media ? media.sizes?.[size]?.url || media.url : undefined

/** Secondi di cache dei contenuti: l'avviso del CMS la svuota subito; questo è il limite di sicurezza. */
export const CMS_REVALIDATE_SECONDS = 300
