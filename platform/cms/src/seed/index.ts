import path from "node:path"
import { fileURLToPath } from "node:url"
import { getPayload } from "payload"
import config from "../payload.config"
import { DEFAULT_LOCALE, HOME_SLUG, LOCALES, STORES } from "../lib/constants"
import { notifyStorefronts, parseRevalidateUrls } from "../lib/revalidate"
import { HERO_TEXT, PAGE_TITLE, USP_TEXT } from "./home-content"

/**
 * Contenuto iniziale: home pubblicata per tutti i negozi, con gli stessi testi
 * della home attuale. Idempotente: se esiste già una home non fa nulla.
 *   docker compose exec cms corepack yarn seed
 */
const dirname = path.dirname(fileURLToPath(import.meta.url))
const context = { disableRevalidate: true }

const run = async () => {
  const payload = await getPayload({ config })

  const existing = await payload.find({ collection: "pages", where: { slug: { equals: HOME_SLUG } }, draft: true, limit: 1, depth: 0 })
  if (existing.totalDocs > 0) {
    payload.logger.info("Home già presente nel CMS: nessuna modifica.")
    return
  }

  const image = await payload.create({
    collection: "media",
    locale: DEFAULT_LOCALE,
    data: { alt: HERO_TEXT.it.alt },
    filePath: path.resolve(dirname, "assets/hero.jpg"),
    context,
  })
  for (const locale of LOCALES.filter((l) => l !== DEFAULT_LOCALE)) {
    await payload.update({ collection: "media", id: image.id, locale, data: { alt: HERO_TEXT[locale].alt }, context })
  }

  const icons = ["truck", "return", "lock", "chat"] as const
  const layoutFor = (locale: (typeof LOCALES)[number], ids?: { hero?: string; usp?: string; uspItems?: string[]; carousel?: string; grid?: string }) => [
    {
      ...(ids?.hero ? { id: ids.hero } : {}),
      blockType: "hero" as const,
      image: image.id,
      eyebrow: HERO_TEXT[locale].eyebrow,
      title: HERO_TEXT[locale].title,
      subtitle: HERO_TEXT[locale].subtitle,
      cta: { label: HERO_TEXT[locale].cta, href: "/store" },
      align: "center" as const,
      theme: "dark" as const,
    },
    {
      ...(ids?.usp ? { id: ids.usp } : {}),
      blockType: "uspBar" as const,
      items: icons.map((icon, i) => ({ ...(ids?.uspItems ? { id: ids.uspItems[i] } : {}), icon, text: USP_TEXT[locale][i] })),
    },
    {
      ...(ids?.carousel ? { id: ids.carousel } : {}),
      blockType: "productCarousel" as const,
      source: "collection" as const,
      collectionHandle: "featured",
      limit: 8,
      showViewAll: true,
    },
  ]

  const page = await payload.create({
    collection: "pages",
    locale: DEFAULT_LOCALE,
    data: { title: PAGE_TITLE.it, slug: HOME_SLUG, stores: [...STORES], layout: layoutFor("it"), _status: "published" },
    context,
  })

  // Le altre lingue: stessi blocchi (stessi id), testi tradotti.
  const blocks = page.layout ?? []
  const ids = {
    hero: blocks[0]?.id ?? undefined,
    usp: blocks[1]?.id ?? undefined,
    uspItems: blocks[1]?.blockType === "uspBar" ? blocks[1].items.map((i) => i.id ?? "") : undefined,
    carousel: blocks[2]?.id ?? undefined,
  }
  for (const locale of LOCALES.filter((l) => l !== DEFAULT_LOCALE)) {
    await payload.update({
      collection: "pages",
      id: page.id,
      locale,
      data: { title: PAGE_TITLE[locale], layout: layoutFor(locale, ids), _status: "published" },
      context,
    })
  }
  payload.logger.info(`Home creata e pubblicata (id ${page.id}) in ${LOCALES.length} lingue.`)

  // Un solo avviso allo storefront alla fine (durante il seed gli avvisi sono spenti).
  const results = await notifyStorefronts(parseRevalidateUrls(process.env.STOREFRONT_REVALIDATE_URLS), process.env.REVALIDATE_SECRET)
  for (const r of results) payload.logger.info(`storefront ${r.ok ? "aggiornato" : "NON aggiornato"} → ${r.url}`)
}

await run()
process.exit(0)
