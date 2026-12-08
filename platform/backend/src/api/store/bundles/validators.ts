import { z } from "@medusajs/framework/zod"

export const StoreListBundlesParams = z.object({
  product_id: z.string().min(1).max(100),
  region_id: z.string().min(1).max(100),
  country_code: z
    .string()
    .trim()
    .length(2)
    .transform((c) => c.toLowerCase())
    .optional(),
})
export type StoreListBundlesParamsType = z.infer<typeof StoreListBundlesParams>

export const StoreAddBundleToCart = z
  .object({
    bundle_id: z.string().min(1).max(100),
    /** Numero di set. */
    quantity: z.number().int().min(1).max(20).default(1),
    /** Variante per gli articoli senza variante fissa: { bundle_item_id: variant_id }. */
    variants: z.record(z.string().min(1).max(100), z.string().min(1).max(100)).optional(),
  })
  .strict()
export type StoreAddBundleToCartType = z.infer<typeof StoreAddBundleToCart>
