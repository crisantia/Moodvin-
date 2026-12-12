import { model } from "@medusajs/framework/utils";

/**
 * Token di accesso CJ salvato nel database: condiviso da tutte le istanze del
 * server (scalabilità orizzontale) e sopravvive ai riavvii. Una riga per chiave
 * API (key_fingerprint = impronta sha256 della chiave, mai la chiave stessa):
 * cambiando chiave dall'Admin non si riusa il token della precedente.
 */
export const CjToken = model.define("cj_token", {
  id: model.id({ prefix: "cjtok" }).primaryKey(),
  /** null = riga creata prima delle impostazioni dall'Admin (chiave del .env). */
  key_fingerprint: model.text().nullable(),
  open_id: model.text().nullable(),
  access_token: model.text(),
  access_token_expires_at: model.dateTime(),
  refresh_token: model.text(),
  refresh_token_expires_at: model.dateTime(),
});
