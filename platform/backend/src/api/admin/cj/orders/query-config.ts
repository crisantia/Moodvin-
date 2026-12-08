export const adminCjOrderFields = [
  "id",
  "order_number",
  "cj_order_id",
  "status",
  "cj_status",
  "logistic_name",
  "tracking_number",
  "fulfillment_id",
  "product_amount_usd",
  "postage_amount_usd",
  "attempts",
  "last_error",
  "sandbox",
  "created_at",
  "updated_at",
  "order.id",
  "order.display_id",
]

export const adminCjOrdersQueryConfig = {
  list: { defaults: adminCjOrderFields, isList: true },
}
