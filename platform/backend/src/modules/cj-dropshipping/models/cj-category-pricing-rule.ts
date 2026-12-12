import { model } from "@medusajs/framework/utils";

/**
 * Regola di prezzo per una categoria (vale anche per le sottocategorie, salvo
 * regole più vicine). `settings` è una sovrascrittura parziale della regola
 * globale (CategoryRuleOverride in utils/cj/pricing.ts): moltiplicatore,
 * margine minimo, finale del prezzo, sconto B2B. La categoria è collegata con
 * un module link in sola lettura (src/links), non con una chiave esterna.
 */
export const CjCategoryPricingRule = model
  .define("cj_category_pricing_rule", {
    id: model.id({ prefix: "cjcpr" }).primaryKey(),
    category_id: model.text(),
    settings: model.json(),
    active: model.boolean().default(true),
  })
  .indexes([{ on: ["category_id"], unique: true, where: "deleted_at IS NULL" }]);
