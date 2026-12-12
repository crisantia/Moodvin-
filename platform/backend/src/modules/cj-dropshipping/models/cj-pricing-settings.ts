import { model } from "@medusajs/framework/utils";

/**
 * Regole di prezzo modificabili dall'Admin (una sola riga). Il contenuto è un
 * PricingSettings (utils/cj/pricing.ts), sempre normalizzato in lettura: un
 * campo mancante o sbagliato prende il valore predefinito.
 */
export const CjPricingSettings = model.define("cj_pricing_settings", {
  id: model.id({ prefix: "cjprc" }).primaryKey(),
  settings: model.json(),
});
