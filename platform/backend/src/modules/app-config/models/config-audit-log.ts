import { model } from "@medusajs/framework/utils"

/**
 * Storico delle modifiche alle impostazioni (audit): chi ha cambiato quale
 * percorso e quando. Mai il valore, nemmeno cifrato: cambiare una chiave di
 * pagamento può dirottare gli incassi, quindi serve sapere chi l'ha fatto senza
 * creare una copia in più del segreto. Solo inserimenti, nessuna modifica.
 *
 * - action "set": valore salvato dall'Admin; "reset": riga cancellata (si torna a
 *   .env / predefinito); "restore": ripristino automatico per la compensazione di
 *   un workflow fallito.
 *
 * Il modulo Audit di Medusa (@medusajs/medusa/audit) farebbe lo stesso, ma è un
 * modulo con licenza (Medusa Cloud): vedi docs/adr/0007-stripe-configurabile-da-admin.md.
 */
export const ConfigAuditLog = model
  .define("config_audit_log", {
    id: model.id({ prefix: "cfglog" }).primaryKey(),
    scope: model.enum(["default", "store"]).default("default"),
    scope_id: model.text().default("0"),
    path: model.text(),
    action: model.enum(["set", "reset", "restore"]),
    is_secret: model.boolean().default(false),
    /** Utente Admin (null = sistema, es. compensazione). */
    actor_id: model.text().nullable(),
  })
  .indexes([{ on: ["path", "created_at"] }])
