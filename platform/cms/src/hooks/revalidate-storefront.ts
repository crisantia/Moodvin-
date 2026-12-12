import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from "payload"
import { affectsPublishedContent, notifyStorefronts, parseRevalidateUrls } from "../lib/revalidate"

const send = async (logger: { info: (m: string) => void; warn: (m: string) => void }, collection: string) => {
  const results = await notifyStorefronts(
    parseRevalidateUrls(process.env.STOREFRONT_REVALIDATE_URLS),
    process.env.REVALIDATE_SECRET
  )
  for (const r of results) {
    if (r.ok) logger.info(`storefront aggiornato (${collection}) → ${r.url}`)
    else logger.warn(`storefront non aggiornato (${collection}) → ${r.url}: ${r.status ?? r.error}`)
  }
}

/** Dopo il salvataggio: lo storefront svuota la cache dei contenuti (etichetta "cms"). */
export const revalidateAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req, collection, context }) => {
  if (context?.disableRevalidate) return doc
  if (affectsPublishedContent(doc, previousDoc)) await send(req.payload.logger, collection.slug)
  return doc
}

export const revalidateAfterDelete: CollectionAfterDeleteHook = async ({ doc, req, collection, context }) => {
  if (context?.disableRevalidate) return doc
  if (affectsPublishedContent(doc)) await send(req.payload.logger, collection.slug)
  return doc
}
