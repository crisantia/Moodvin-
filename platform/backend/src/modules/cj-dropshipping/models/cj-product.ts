import { model } from "@medusajs/framework/utils";
import { CjVariant } from "./cj-variant";

/**
 * Prodotto CJ importato. Il collegamento al prodotto Medusa passa dalle varianti
 * (module link product_variant ↔ cj_variant), mai da foreign key tra moduli.
 */
export const CjProduct = model
  .define("cj_product", {
    id: model.id({ prefix: "cjprod" }).primaryKey(),
    /** pid di CJ. */
    cj_pid: model.text().unique(),
    cj_sku: model.text().nullable(),
    name: model.text(),
    /** Paese del magazzino CJ da cui si spedisce (es. "CN", "DE"). */
    from_country_code: model.text().default("CN"),
    /** Ultima sincronizzazione riuscita di costi e giacenze. */
    last_synced_at: model.dateTime().nullable(),
    variants: model.hasMany(() => CjVariant, { mappedBy: "product" }),
  })
  .cascades({ delete: ["variants"] });
