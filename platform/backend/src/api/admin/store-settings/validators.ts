import { z } from "@medusajs/framework/zod"

/** Modifica parziale degli interruttori: solo chiavi note, solo booleani. */
export const AdminUpdateStoreSettings = z
  .object({
    cart_drawer_promo_code: z.boolean(),
    offer_badges: z.boolean(),
    margin_protection: z.boolean(),
    bundles_enabled: z.boolean(),
  })
  .partial()
  .strict()
export type AdminUpdateStoreSettingsType = z.infer<typeof AdminUpdateStoreSettings>
