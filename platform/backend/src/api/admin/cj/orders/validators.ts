import { z } from "@medusajs/framework/zod"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"

const STATUSES = ["pending", "created", "paid", "shipped", "delivered", "cancelled", "failed"] as const

export type AdminGetCjOrdersParamsType = z.infer<typeof AdminGetCjOrdersParams>
export const AdminGetCjOrdersParams = createFindParams({ limit: 20, offset: 0 }).merge(
  z.object({
    status: z.union([z.enum(STATUSES), z.array(z.enum(STATUSES))]).optional(),
    /** Id dell'ordine Medusa (= orderNumber su CJ), per il widget della pagina ordine. */
    order_number: z.string().optional(),
  })
)

export type AdminSyncCjOrdersType = z.infer<typeof AdminSyncCjOrders>
export const AdminSyncCjOrders = z.object({ limit: z.number().int().min(1).max(100).optional() }).strict()
