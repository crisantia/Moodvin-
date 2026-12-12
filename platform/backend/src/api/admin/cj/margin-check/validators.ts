import { z } from "@medusajs/framework/zod"

/** GET /admin/cj/margin-check: un listino oppure una promozione (esattamente uno dei due). */
export const AdminCjMarginCheckParams = z
  .object({
    price_list_id: z.string().trim().min(1).optional(),
    promotion_id: z.string().trim().min(1).optional(),
  })
  .refine((v) => !!v.price_list_id !== !!v.promotion_id, {
    message: "Indicare price_list_id oppure promotion_id",
  })
export type AdminCjMarginCheckParamsType = z.infer<typeof AdminCjMarginCheckParams>
