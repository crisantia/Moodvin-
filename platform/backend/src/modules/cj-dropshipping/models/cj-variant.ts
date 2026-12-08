import { model } from "@medusajs/framework/utils";
import { CjProduct } from "./cj-product";

/** Variante CJ (vid) con il suo costo d'acquisto. Collegata alla variante Medusa via module link. */
export const CjVariant = model
  .define("cj_variant", {
    id: model.id({ prefix: "cjvar" }).primaryKey(),
    /** vid di CJ: identifica la variante negli ordini e nelle giacenze. */
    cj_vid: model.text().unique(),
    cj_sku: model.text().nullable(),
    /** Costo d'acquisto da CJ in USD (prezzo di vendita CJ al dropshipper). */
    cost_usd: model.bigNumber(),
    weight_g: model.number().nullable(),
    /** Spedizione CJ stimata per 1 pezzo verso il paese principale (USD) e corriere scelto. */
    shipping_usd: model.bigNumber().nullable(),
    shipping_logistic: model.text().nullable(),
    shipping_checked_at: model.dateTime().nullable(),
    /** true se il prezzo B2C è stato scritto a mano: "Applica regola" non lo tocca. */
    manual_price: model.boolean().default(false),
    /** Ultima giacenza letta da CJ nel paese di spedizione. */
    last_known_stock: model.number().default(0),
    last_synced_at: model.dateTime().nullable(),
    product: model.belongsTo(() => CjProduct, { mappedBy: "variants" }),
  })
  .indexes([{ on: ["last_synced_at"] }]);
