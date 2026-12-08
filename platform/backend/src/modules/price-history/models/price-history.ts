import { model } from "@medusajs/framework/utils"

/**
 * Prezzo effettivo (con eventuali listini sconto) di una variante in una valuta,
 * registrato solo quando cambia. Serve per la direttiva Omnibus: il prezzo più
 * basso dei 30 giorni precedenti una riduzione (docs/adr, utils/price-history.ts).
 */
export const PriceHistory = model
  .define("price_history", {
    id: model.id({ prefix: "prh" }).primaryKey(),
    variant_id: model.text(),
    currency_code: model.text(),
    amount: model.bigNumber(),
    /** Listino che determinava il prezzo (null = prezzo base). */
    price_list_id: model.text().nullable(),
    recorded_at: model.dateTime(),
  })
  .indexes([{ on: ["variant_id", "currency_code", "recorded_at"] }])
