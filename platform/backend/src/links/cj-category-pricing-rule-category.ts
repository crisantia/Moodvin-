import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import CjDropshippingModule from "../modules/cj-dropshipping";

/**
 * Regola di prezzo CJ → categoria del negozio, tramite il campo category_id.
 * Link in sola lettura: nessuna tabella né chiave esterna tra i moduli, serve
 * a leggere la categoria con query.graph ("category.name").
 */
export default defineLink(
  { linkable: CjDropshippingModule.linkable.cjCategoryPricingRule, field: "category_id" },
  { ...ProductModule.linkable.productCategory.id, alias: "category" },
  { readOnly: true }
);
