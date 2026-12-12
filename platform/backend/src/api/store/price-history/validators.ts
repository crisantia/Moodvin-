import { z } from "@medusajs/framework/zod"

const idList = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter(Boolean))
  .pipe(z.array(z.string().min(1).max(100)).max(100))
  .optional()

export const StorePriceHistoryLowestParams = z
  .object({
    variant_ids: idList,
    /** Per le schede della ricerca (l'indice ha i prezzi per prodotto): variante più economica. */
    product_ids: idList,
    currency_code: z.string().trim().length(3).transform((c) => c.toLowerCase()),
    days: z.coerce.number().int().min(1).max(90).default(30),
  })
  .refine((q) => (q.variant_ids?.length ?? 0) + (q.product_ids?.length ?? 0) > 0, {
    message: "variant_ids o product_ids obbligatori",
  })
export type StorePriceHistoryLowestParamsType = z.infer<typeof StorePriceHistoryLowestParams>
