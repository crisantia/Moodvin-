import { model } from "@medusajs/framework/utils";

export const CJ_ORDER_STATUSES = [
  "pending", // in coda, non ancora inviato a CJ
  "created", // creato su CJ, in attesa di pagamento
  "paid", // pagato su CJ (saldo), in lavorazione
  "shipped", // spedito, tracking disponibile
  "delivered",
  "cancelled",
  "failed", // invio fallito: vedi last_error, si può riprovare
] as const;

/**
 * Ordine inviato a CJ per un ordine Medusa (module link order ↔ cj_order).
 * order_number è l'orderNumber univoco per CJ (= id ordine Medusa): garantisce
 * che lo stesso ordine non venga mai creato due volte (idempotenza).
 */
export const CjOrder = model
  .define("cj_order", {
    id: model.id({ prefix: "cjord" }).primaryKey(),
    order_number: model.text().unique(),
    cj_order_id: model.text().nullable(),
    status: model.enum([...CJ_ORDER_STATUSES]).default("pending"),
    /** Stato originale di CJ (CREATED, UNSHIPPED, SHIPPED…), per diagnostica. */
    cj_status: model.text().nullable(),
    logistic_name: model.text().nullable(),
    tracking_number: model.text().nullable(),
    /** Id della spedizione Medusa creata col tracking (evita doppioni). */
    fulfillment_id: model.text().nullable(),
    product_amount_usd: model.bigNumber().nullable(),
    postage_amount_usd: model.bigNumber().nullable(),
    attempts: model.number().default(0),
    last_error: model.text().nullable(),
    sandbox: model.boolean().default(false),
  })
  .indexes([{ on: ["status"] }]);
