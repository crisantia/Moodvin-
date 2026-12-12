import "server-only"

import { CMS_REVALIDATE_SECONDS, pickForStore, visibleBlocks } from "@/lib/cms/resolve"
import {
  type CmsBlock,
  type CmsCategoryDoc,
  type CmsPageDoc,
  categoryDocSchema,
  pageDocSchema,
  parseBlocks,
  parseDocs,
} from "@/lib/cms/schema"
import { globalCatalogTag } from "@/lib/cache/catalog-tags"
import { getStoreContext } from "@/lib/stores/context"
import { getLocale } from "next-intl/server"
import { cache } from "react"
import type { z } from "zod"

/**
 * Contenuti dal CMS Payload (platform/cms), solo lato server.
 * - Solo contenuti pubblicati (l'API pubblica di Payload non restituisce bozze).
 * - Cache con etichetta "catalog:cms": il CMS la svuota alla pubblicazione.
 * - Mai bloccante: CMS spento, lento (timeout) o risposta strana → null, e la
 *   pagina usa il suo contenuto predefinito.
 */

const CMS_TIMEOUT_MS = 2500

const cmsUrl = () => process.env.CMS_URL?.replace(/\/+$/, "") || null

const logged = new Set<string>()
const warnOnce = (key: string, message: string) => {
  if (logged.has(key)) return
  logged.add(key)
  console.warn(`[cms] ${message}`)
}

const fetchDocs = async <T>(collection: string, where: Record<string, string>, schema: z.ZodType<T>): Promise<T[] | null> => {
  const base = cmsUrl()
  if (!base) return null
  const [store, locale] = await Promise.all([getStoreContext(), getLocale()])
  const params = new URLSearchParams({
    locale,
    "fallback-locale": "it",
    depth: "1",
    limit: "20",
    "where[stores][in]": store.id,
  })
  for (const [key, value] of Object.entries(where)) params.set(`where[${key}][equals]`, value)

  try {
    const res = await fetch(`${base}/api/${collection}?${params}`, {
      next: { tags: [globalCatalogTag("cms")], revalidate: CMS_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(CMS_TIMEOUT_MS),
    })
    if (!res.ok) {
      warnOnce(`${collection}:${res.status}`, `${collection}: risposta ${res.status}`)
      return null
    }
    return parseDocs(schema, await res.json())
  } catch (error) {
    warnOnce(`${collection}:err`, `${collection} non raggiungibile: ${error instanceof Error ? error.message : error}`)
    return null
  }
}

const toBlocks = (raw: unknown, context: string): CmsBlock[] => {
  const { blocks, rejected } = parseBlocks(raw)
  for (const r of rejected) warnOnce(`${context}:${r.index}:${r.reason}`, `${context}: blocco ${r.index} (${r.blockType}) scartato: ${r.reason}`)
  return visibleBlocks(blocks)
}

export type CmsPage = { doc: CmsPageDoc; blocks: CmsBlock[] }

/** Pagina CMS per slug (es. "home") nel negozio e nella lingua correnti. */
export const getCmsPage = cache(async (slug: string): Promise<CmsPage | null> => {
  const docs = await fetchDocs("pages", { slug }, pageDocSchema)
  const store = await getStoreContext()
  const doc = docs ? pickForStore(docs, store.id) : null
  return doc ? { doc, blocks: toBlocks(doc.layout, `pages/${slug}`) } : null
})

export type CmsCategory = { doc: CmsCategoryDoc; top: CmsBlock[]; bottom: CmsBlock[] }

/** Contenuti di una categoria Medusa (per handle) nel negozio e nella lingua correnti. */
export const getCmsCategory = cache(async (handle: string): Promise<CmsCategory | null> => {
  const docs = await fetchDocs("category-content", { categoryHandle: handle }, categoryDocSchema)
  const store = await getStoreContext()
  const doc = docs ? pickForStore(docs, store.id) : null
  return doc
    ? { doc, top: toBlocks(doc.top, `category/${handle}:top`), bottom: toBlocks(doc.bottom, `category/${handle}:bottom`) }
    : null
})
