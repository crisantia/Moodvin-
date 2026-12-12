import { model } from "@medusajs/framework/utils"
import { BundleItem } from "./bundle-item"

/**
 * Bundle "Spesso comprati insieme": un prodotto principale più 1–4 abbinati con
 * uno sconto se si comprano tutti (docs/adr/0004-bundle.md).
 */
export const Bundle = model
  .define("bundle", {
    id: model.id({ prefix: "bndl" }).primaryKey(),
    title: model.text(),
    /** Interruttore del singolo bundle (c'è anche quello generale bundles_enabled). */
    active: model.boolean().default(true),
    discount_type: model.enum(["percentage", "fixed"]).default("percentage"),
    /** Percentuale (0–90) o importo fisso per set nella valuta `currency_code`. */
    discount_value: model.bigNumber(),
    /** Valuta dello sconto fisso (per la percentuale non conta). */
    currency_code: model.text().default("eur"),
    starts_at: model.dateTime().nullable(),
    ends_at: model.dateTime().nullable(),
    metadata: model.json().nullable(),
    items: model.hasMany(() => BundleItem, { mappedBy: "bundle" }),
  })
  .cascades({ delete: ["items"] })
  .indexes([{ on: ["active"] }])
