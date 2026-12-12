import { model } from "@medusajs/framework/utils";

/**
 * Eventi webhook di CJ già ricevuti. CJ non ripete gli invii falliti ma può
 * mandare lo stesso evento più volte: message_id univoco = elaborazione una volta sola.
 */
export const CjWebhookEvent = model
  .define("cj_webhook_event", {
    id: model.id({ prefix: "cjwh" }).primaryKey(),
    message_id: model.text().unique(),
    type: model.text(),
    message_type: model.text(),
    payload: model.json(),
    processed_at: model.dateTime().nullable(),
    error: model.text().nullable(),
  })
  .indexes([{ on: ["processed_at"] }]);
