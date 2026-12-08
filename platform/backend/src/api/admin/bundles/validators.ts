import { z } from "@medusajs/framework/zod"

const dateOrNull = z
  .union([z.string().datetime({ offset: true }), z.null()])
  .optional()
  .transform((v) => v ?? null)

export const AdminBundleItem = z.object({
  product_id: z.string().min(1),
  variant_id: z.string().min(1).nullish(),
  quantity: z.number().int().min(1).max(20).default(1),
  position: z.number().int().min(0).optional(),
  is_main: z.boolean().default(false),
})

/** Corpo di creazione e modifica (completo: gli articoli si sostituiscono). */
export const AdminUpsertBundle = z
  .object({
    title: z.string().trim().min(1).max(200),
    active: z.boolean().default(true),
    discount_type: z.enum(["percentage", "fixed"]),
    discount_value: z.number().positive(),
    currency_code: z.string().trim().length(3).toLowerCase().default("eur"),
    starts_at: dateOrNull,
    ends_at: dateOrNull,
    items: z.array(AdminBundleItem).min(2).max(5),
  })
  .strict()
export type AdminUpsertBundleType = z.infer<typeof AdminUpsertBundle>

/** Solo interruttore (attiva/disattiva dalla lista). */
export const AdminToggleBundle = z.object({ active: z.boolean() }).strict()

export const AdminUpdateBundle = z.union([AdminUpsertBundle, AdminToggleBundle])
export type AdminUpdateBundleType = z.infer<typeof AdminUpdateBundle>

export const AdminListBundlesParams = z.object({
  q: z.string().trim().max(200).optional(),
  product_id: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
})
export type AdminListBundlesParamsType = z.infer<typeof AdminListBundlesParams>

export const AdminBundleFloorCheck = z
  .object({
    discount_type: z.enum(["percentage", "fixed"]),
    discount_value: z.number().min(0),
    items: z
      .array(
        z.object({
          product_id: z.string().min(1),
          variant_id: z.string().min(1).nullish(),
          quantity: z.number().int().min(1).max(20).default(1),
        })
      )
      .min(1)
      .max(5),
  })
  .strict()
export type AdminBundleFloorCheckType = z.infer<typeof AdminBundleFloorCheck>
