import { z } from "@medusajs/framework/zod"

export const StoreOffersParams = z.object({
  product_ids: z
    .union([z.string(), z.array(z.string())])
    .transform((v) => (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter(Boolean))
    .pipe(z.array(z.string().min(1).max(100)).min(1).max(100)),
  currency_code: z.string().trim().length(3).transform((c) => c.toLowerCase()).optional(),
  region_id: z.string().trim().min(1).max(100).optional(),
  country_code: z.string().trim().length(2).transform((c) => c.toLowerCase()).optional(),
})
export type StoreOffersParamsType = z.infer<typeof StoreOffersParams>
