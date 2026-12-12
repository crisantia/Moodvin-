import { model } from "@medusajs/framework/utils"

/**
 * Un'impostazione configurabile dall'Admin, sul modello di core_config_data di
 * Magento: una riga per (ambito, id ambito, percorso). Vedi docs/adr/0005-impostazioni-configurabili.md.
 *
 * - scope "default" (scope_id "0") vale per tutto; scope "store" (scope_id = chiave
 *   del negozio) la sovrascrive per un negozio del multistore.
 * - value: JSON per i valori normali; per i segreti (is_secret) testo cifrato
 *   AES-256-GCM "enc:v1:…" (utils/config/secret-crypto.ts), mai in chiaro.
 * - Nessuna riga = si usa la variabile d'ambiente o il predefinito del codice.
 */
export const ConfigEntry = model
  .define("config_entry", {
    id: model.id({ prefix: "cfg" }).primaryKey(),
    scope: model.enum(["default", "store"]).default("default"),
    scope_id: model.text().default("0"),
    /** Percorso "area/campo", es. "cj/api_key". */
    path: model.text(),
    value: model.text().nullable(),
    is_secret: model.boolean().default(false),
    /** Id dell'utente Admin che ha salvato l'ultima modifica (audit). */
    updated_by: model.text().nullable(),
  })
  .indexes([{ on: ["scope", "scope_id", "path"], unique: true, where: "deleted_at IS NULL" }])
