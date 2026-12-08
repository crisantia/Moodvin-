import { model } from "@medusajs/framework/utils";

/**
 * Token di accesso CJ salvato nel database: condiviso da tutte le istanze del
 * server (scalabilità orizzontale) e sopravvive ai riavvii. Una sola riga.
 */
export const CjToken = model.define("cj_token", {
  id: model.id({ prefix: "cjtok" }).primaryKey(),
  open_id: model.text().nullable(),
  access_token: model.text(),
  access_token_expires_at: model.dateTime(),
  refresh_token: model.text(),
  refresh_token_expires_at: model.dateTime(),
});
