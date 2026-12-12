import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  revalidateUrls,
  STOREFRONT_REVALIDATE_EVENTS,
  type StorefrontCatalogTag,
  tagsForEvent,
} from "../utils/storefront-revalidate"

/** Gli eventi di un'importazione arrivano a raffica: un solo avviso ogni FLUSH_MS. */
const FLUSH_MS = 1500
const TIMEOUT_MS = 3000

const pending = new Set<StorefrontCatalogTag>()
let timer: NodeJS.Timeout | null = null

type Logger = { warn: (msg: string) => void; debug?: (msg: string) => void }

const flush = async (logger: Logger) => {
  timer = null
  const tags = [...pending]
  pending.clear()
  const urls = revalidateUrls(process.env.STOREFRONT_REVALIDATE_URLS)
  const secret = process.env.REVALIDATE_SECRET
  if (!tags.length || !urls.length || !secret) return

  await Promise.all(
    urls.map(async (url) => {
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", "x-revalidate-secret": secret },
          body: JSON.stringify({ tags }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        if (!response.ok) logger.warn(`Storefront revalidate ${url}: HTTP ${response.status}`)
      } catch (error) {
        // Mai bloccare il backend: la cache dello storefront scade comunque da sola.
        logger.warn(`Storefront revalidate ${url} non raggiungibile: ${(error as Error).message}`)
      }
    })
  )
}

/**
 * Avvisa lo storefront quando cambia il catalogo (prodotti, categorie,
 * collezioni, region) così aggiorna subito menu, liste e prezzi.
 * Configurazione: STOREFRONT_REVALIDATE_URLS e REVALIDATE_SECRET (uguale allo storefront).
 */
export default async function storefrontRevalidate({ event, container }: SubscriberArgs<unknown>) {
  const tags = tagsForEvent(event.name)
  if (!tags.length || !process.env.STOREFRONT_REVALIDATE_URLS) return
  tags.forEach((t) => pending.add(t))
  if (!timer) {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER) as Logger
    timer = setTimeout(() => void flush(logger), FLUSH_MS)
  }
}

export const config: SubscriberConfig = {
  event: STOREFRONT_REVALIDATE_EVENTS,
  context: { subscriberId: "storefront-revalidate" },
}
