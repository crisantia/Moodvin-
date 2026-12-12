import { z } from "zod"

/**
 * Forma dei contenuti del CMS Payload (platform/cms/src/blocks), validata qui:
 * un blocco malformato o sconosciuto si scarta, il resto della pagina resta.
 * Modulo puro, testato in __tests__/schema.test.ts.
 */

const text = z.string().trim().min(1).nullish().catch(null)
const href = z.string().nullish().catch(null)

const imageSize = z.object({ url: z.string().nullish(), width: z.number().nullish(), height: z.number().nullish() })

export const mediaSchema = z.object({
  url: z.string().min(1),
  alt: z.string().nullish(),
  width: z.number().nullish(),
  height: z.number().nullish(),
  sizes: z
    .object({ mobile: imageSize.nullish(), tablet: imageSize.nullish(), desktop: imageSize.nullish() })
    .partial()
    .nullish(),
})
export type CmsMedia = z.infer<typeof mediaSchema>

/** Immagine facoltativa: se non è un oggetto valido (es. solo l'id) diventa null. */
const optionalMedia = mediaSchema.nullish().catch(null)

const cta = z.object({ label: text, href }).nullish().catch(null)

const visibility = {
  visibleFrom: z.string().nullish().catch(null),
  visibleUntil: z.string().nullish().catch(null),
}

const base = { id: z.string().nullish(), blockName: z.string().nullish(), ...visibility }

export const heroBlock = z.object({
  ...base,
  blockType: z.literal("hero"),
  image: mediaSchema,
  mobileImage: optionalMedia,
  eyebrow: text,
  title: z.string().trim().min(1),
  subtitle: text,
  cta,
  align: z.enum(["left", "center"]).catch("center"),
  theme: z.enum(["dark", "light"]).catch("dark"),
})

export const bannerRowBlock = z.object({
  ...base,
  blockType: z.literal("bannerRow"),
  banners: z
    .array(
      z.object({
        id: z.string().nullish(),
        image: mediaSchema,
        mobileImage: optionalMedia,
        title: text,
        subtitle: text,
        href,
      })
    )
    .min(1)
    .max(3),
})

export const productCarouselBlock = z.object({
  ...base,
  blockType: z.literal("productCarousel"),
  title: text,
  source: z.enum(["category", "collection", "products"]),
  categoryHandle: text,
  collectionHandle: text,
  productHandles: z
    .array(z.object({ handle: z.string().min(1) }))
    .nullish()
    .catch(null),
  limit: z.number().int().min(2).max(24).nullish().catch(8),
  showViewAll: z.boolean().nullish().catch(true),
})

export const categoryGridBlock = z.object({
  ...base,
  blockType: z.literal("categoryGrid"),
  title: text,
  categories: z
    .array(z.object({ id: z.string().nullish(), handle: z.string().min(1), label: text, image: optionalMedia }))
    .min(1),
})

export const imageTextBlock = z.object({
  ...base,
  blockType: z.literal("imageText"),
  image: mediaSchema,
  title: text,
  bodyHtml: z.string().nullish().catch(null),
  cta,
  imagePosition: z.enum(["left", "right"]).catch("left"),
})

export const richTextBlock = z.object({
  ...base,
  blockType: z.literal("richText"),
  contentHtml: z.string().min(1),
})

export const USP_ICONS = ["truck", "return", "lock", "chat", "star", "leaf"] as const

export const uspBarBlock = z.object({
  ...base,
  blockType: z.literal("uspBar"),
  items: z.array(z.object({ id: z.string().nullish(), icon: z.enum(USP_ICONS).catch("star"), text: z.string().min(1) })).min(1),
})

export const blockSchema = z.discriminatedUnion("blockType", [
  heroBlock,
  bannerRowBlock,
  productCarouselBlock,
  categoryGridBlock,
  imageTextBlock,
  richTextBlock,
  uspBarBlock,
])
export type CmsBlock = z.infer<typeof blockSchema>
export type CmsBlockOf<T extends CmsBlock["blockType"]> = Extract<CmsBlock, { blockType: T }>

/** Blocchi validi di una lista; quelli non validi si scartano (con il motivo, per i log). */
export const parseBlocks = (raw: unknown): { blocks: CmsBlock[]; rejected: { index: number; blockType?: string; reason: string }[] } => {
  const list = Array.isArray(raw) ? raw : []
  const blocks: CmsBlock[] = []
  const rejected: { index: number; blockType?: string; reason: string }[] = []
  list.forEach((item, index) => {
    const res = blockSchema.safeParse(item)
    if (res.success) blocks.push(res.data)
    else
      rejected.push({
        index,
        blockType: (item as { blockType?: string } | null)?.blockType,
        reason: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      })
  })
  return { blocks, rejected }
}

const scoped = {
  id: z.union([z.string(), z.number()]).transform(String),
  stores: z.array(z.string()).catch([]),
  updatedAt: z.string().nullish(),
}

export const pageDocSchema = z.object({
  ...scoped,
  slug: z.string(),
  title: z.string().nullish(),
  layout: z.unknown().optional(),
  seo: z.object({ title: text, description: text }).nullish().catch(null),
})
export type CmsPageDoc = z.infer<typeof pageDocSchema>

export const categoryDocSchema = z.object({
  ...scoped,
  categoryHandle: z.string(),
  top: z.unknown().optional(),
  bottom: z.unknown().optional(),
})
export type CmsCategoryDoc = z.infer<typeof categoryDocSchema>

/** Risposta di lista di Payload: { docs: [...] }; i documenti non validi si scartano. */
export const parseDocs = <T>(schema: z.ZodType<T>, body: unknown): T[] => {
  const docs = (body as { docs?: unknown } | null)?.docs
  if (!Array.isArray(docs)) return []
  return docs.flatMap((d) => {
    const res = schema.safeParse(d)
    return res.success ? [res.data] : []
  })
}
