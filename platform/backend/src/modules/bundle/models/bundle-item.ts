import { model } from "@medusajs/framework/utils"
import { Bundle } from "./bundle"

/**
 * Articolo del bundle. product_id/variant_id puntano al modulo prodotti tramite
 * module link in sola lettura (src/links/bundle-item-*.ts), mai foreign key.
 */
export const BundleItem = model
  .define("bundle_item", {
    id: model.id({ prefix: "bndli" }).primaryKey(),
    product_id: model.text(),
    /** Variante fissa; null = qualsiasi variante del prodotto. */
    variant_id: model.text().nullable(),
    /** Pezzi di questo articolo in un set del bundle. */
    quantity: model.number().default(1),
    position: model.number().default(0),
    /** Prodotto principale (uno per bundle): la pagina dove compare il riquadro. */
    is_main: model.boolean().default(false),
    bundle: model.belongsTo(() => Bundle, { mappedBy: "items" }),
  })
  .indexes([{ on: ["product_id"] }, { on: ["variant_id"] }])
