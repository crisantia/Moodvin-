import { z } from "@medusajs/framework/zod"

export const AdminCjCatalogParams = z.object({
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
  country: z.string().trim().length(2).optional(),
})
export type AdminCjCatalogParamsType = z.infer<typeof AdminCjCatalogParams>

/** ?pids=a,b,c — al massimo 20 prodotti per richiesta (una chiamata CJ ciascuno). */
export const AdminCjCatalogOriginsParams = z.object({
  pids: z
    .string()
    .trim()
    .min(1)
    .transform((v) => [...new Set(v.split(",").map((p) => p.trim()).filter(Boolean))])
    .pipe(z.array(z.string().max(100)).min(1).max(20)),
})
export type AdminCjCatalogOriginsParamsType = z.infer<typeof AdminCjCatalogOriginsParams>

export const AdminCjImportProduct = z.object({
  pid: z.string().trim().min(1).max(100),
  status: z.enum(["draft", "published"]).default("draft"),
  category_ids: z.array(z.string().trim().min(1)).max(10).optional(),
  collection_id: z.string().trim().min(1).nullish(),
  auto_category: z.boolean().default(true),
  pricing: z
    .object({
      multiplier: z.number().positive().max(100).optional(),
      minMarginEur: z.number().min(0).max(10000).optional(),
      ending: z.union([z.literal(0.99), z.literal(0.9), z.literal(0)]).optional(),
    })
    .optional(),
})
export type AdminCjImportProductType = z.infer<typeof AdminCjImportProduct>

export const AdminCjSyncInventory = z.object({
  limit: z.number().int().min(1).max(500).default(100),
})
export type AdminCjSyncInventoryType = z.infer<typeof AdminCjSyncInventory>

export const AdminCjProductsParams = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
})
export type AdminCjProductsParamsType = z.infer<typeof AdminCjProductsParams>
