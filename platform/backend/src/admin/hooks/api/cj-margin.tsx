import { FetchError } from "@medusajs/js-sdk"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

/** Avvisi "Protezione del margine" (GET /admin/cj/margin-check) per listini e promozioni. */

type RowIdentity = {
  variant_id: string
  product_id: string | null
  product_title: string
  variant_title: string | null
  sku: string | null
  thumbnail: string | null
  base_price: number | null
  floor_price: number | null
}

export type CjPriceListBreach = RowIdentity & { list_price: number; min_quantity: number | null; gap: number }

export type CjPromotionRisk = RowIdentity & {
  sale_price: number | null
  sale_price_list: string | null
  effective_price: number
  worst_unit_price: number
  scenario: "percentage" | "fixed_single_unit" | "buyget_same_line" | "buyget_free_item"
  breach: boolean
  below_floor_without_promotion: boolean
}

export type CjPriceListMarginCheck = {
  kind: "price_list"
  margin_protection: boolean
  checked: number
  breaches: CjPriceListBreach[]
}

export type CjPromotionMarginCheck = {
  kind: "promotion"
  margin_protection: boolean
  checked: number
  risks: CjPromotionRisk[]
}

const cjMarginQueryKey = queryKeysFactory("cjMarginCheck")

export const useCjPriceListMarginCheck = (priceListId: string) =>
  useQuery<CjPriceListMarginCheck, FetchError>({
    queryKey: cjMarginQueryKey.detail(`price_list:${priceListId}`),
    queryFn: () => sdk.client.fetch("/admin/cj/margin-check", { query: { price_list_id: priceListId } }),
  })

export const useCjPromotionMarginCheck = (promotionId: string) =>
  useQuery<CjPromotionMarginCheck, FetchError>({
    queryKey: cjMarginQueryKey.detail(`promotion:${promotionId}`),
    queryFn: () => sdk.client.fetch("/admin/cj/margin-check", { query: { promotion_id: promotionId } }),
  })
