import { z } from "@medusajs/framework/zod"

const money = z.number().min(0).max(100000)

export const AdminCjPricingSettings = z.object({
  tiers: z
    .array(z.object({ max_cost_eur: money.nullable(), multiplier: z.number().positive().max(100) }))
    .min(1)
    .max(20)
    .optional(),
  min_margin_eur: money.optional(),
  ending: z.union([z.literal(0.99), z.literal(0.9), z.literal(0)]).optional(),
  usd_to_eur: z.number().positive().max(100).optional(),
  vat_rate: z.number().min(0).max(1).optional(),
  payment_fee_percent: z.number().min(0).max(50).optional(),
  payment_fee_fixed_eur: z.number().min(0).max(100).optional(),
  include_shipping_in_price: z.boolean().optional(),
  b2b_discount_percent: z.number().min(0).max(90).optional(),
})
export type AdminCjPricingSettingsType = z.infer<typeof AdminCjPricingSettings>

export const AdminCjPricingVariantsParams = z.object({
  q: z.string().trim().max(200).optional(),
  only_low_margin: z.preprocess((v) => v === "true" || v === true, z.boolean()).default(false),
  product_id: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})
export type AdminCjPricingVariantsParamsType = z.infer<typeof AdminCjPricingVariantsParams>

export const AdminCjUpdatePrices = z.object({
  updates: z
    .array(z.object({ variant_id: z.string().trim().min(1), amount: z.number().positive().max(1000000) }))
    .min(1)
    .max(500),
})
export type AdminCjUpdatePricesType = z.infer<typeof AdminCjUpdatePrices>

export const AdminCjApplyRule = z.object({
  variant_ids: z.array(z.string().trim().min(1)).min(1).max(500),
  /** true: anche i prezzi scritti a mano tornano alla regola. */
  override_manual: z.boolean().default(false),
})
export type AdminCjApplyRuleType = z.infer<typeof AdminCjApplyRule>

export const AdminCjRefreshShipping = z.object({
  variant_ids: z.array(z.string().trim().min(1)).max(500).optional(),
  limit: z.number().int().min(1).max(100).default(20),
  force: z.boolean().default(false),
})
export type AdminCjRefreshShippingType = z.infer<typeof AdminCjRefreshShipping>

export const AdminCjSyncB2b = z.object({
  variant_ids: z.array(z.string().trim().min(1)).max(5000).optional(),
})
export type AdminCjSyncB2bType = z.infer<typeof AdminCjSyncB2b>

/** Sovrascrittura parziale della regola globale: null = usa il valore globale. */
const CategoryRuleOverride = z.object({
  multiplier: z.number().positive().max(100).nullable().optional(),
  min_margin_eur: money.nullable().optional(),
  ending: z.union([z.literal(0.99), z.literal(0.9), z.literal(0)]).nullable().optional(),
  b2b_discount_percent: z.number().min(0).max(90).nullable().optional(),
})

export const AdminCjCreateCategoryRule = z.object({
  category_id: z.string().trim().min(1),
  settings: CategoryRuleOverride.default({}),
  active: z.boolean().default(true),
})
export type AdminCjCreateCategoryRuleType = z.infer<typeof AdminCjCreateCategoryRule>

export const AdminCjUpdateCategoryRule = z.object({
  category_id: z.string().trim().min(1).optional(),
  settings: CategoryRuleOverride.optional(),
  active: z.boolean().optional(),
})
export type AdminCjUpdateCategoryRuleType = z.infer<typeof AdminCjUpdateCategoryRule>
