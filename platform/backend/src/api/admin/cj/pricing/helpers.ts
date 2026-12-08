import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { basePriceEur, type PriceLike } from "../../../../utils/cj/price-rows"
import {
  landedCostEur,
  marginBreakdown,
  retailPriceFromRule,
  type MarginBreakdown,
  type PricingSettings,
} from "../../../../utils/cj/pricing"

export type CjPricingRow = {
  cj_variant_id: string
  cj_vid: string
  product_id: string | null
  product_title: string
  product_status: string | null
  thumbnail: string | null
  variant_id: string | null
  variant_title: string | null
  sku: string | null
  cost_usd: number
  shipping_usd: number | null
  shipping_logistic: string | null
  shipping_checked_at: string | null
  landed_cost_eur: number
  price_eur: number | null
  margin: MarginBreakdown | null
  rule_price_eur: number
  stock: number | null
}

type GraphVariant = {
  id: string
  cj_vid: string
  cost_usd: number | string
  shipping_usd: number | string | null
  shipping_logistic: string | null
  shipping_checked_at: string | Date | null
  last_known_stock: number | null
  product?: { name?: string | null } | null
  product_variant?: {
    id: string
    title?: string | null
    sku?: string | null
    product?: { id: string; title?: string | null; status?: string | null; thumbnail?: string | null } | null
    price_set?: { prices?: (PriceLike | null)[] | null } | null
  } | null
}

const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v))

export const toPricingRow = (v: GraphVariant, s: PricingSettings): CjPricingRow => {
  const cost = num(v.cost_usd) ?? 0
  const shipping = num(v.shipping_usd)
  const pv = v.product_variant ?? null
  const price = basePriceEur(pv?.price_set?.prices)
  return {
    cj_variant_id: v.id,
    cj_vid: v.cj_vid,
    product_id: pv?.product?.id ?? null,
    product_title: pv?.product?.title ?? v.product?.name ?? "—",
    product_status: pv?.product?.status ?? null,
    thumbnail: pv?.product?.thumbnail ?? null,
    variant_id: pv?.id ?? null,
    variant_title: pv?.title ?? null,
    sku: pv?.sku ?? null,
    cost_usd: cost,
    shipping_usd: shipping,
    shipping_logistic: v.shipping_logistic ?? null,
    shipping_checked_at: v.shipping_checked_at ? new Date(v.shipping_checked_at).toISOString() : null,
    landed_cost_eur: landedCostEur(cost, shipping, s),
    price_eur: price,
    margin: price === null ? null : marginBreakdown(price, cost, shipping, s),
    rule_price_eur: retailPriceFromRule(cost, shipping, s),
    stock: v.last_known_stock ?? null,
  }
}

const FIELDS = [
  "id",
  "cj_vid",
  "cost_usd",
  "shipping_usd",
  "shipping_logistic",
  "shipping_checked_at",
  "last_known_stock",
  "product.name",
  "product_variant.id",
  "product_variant.title",
  "product_variant.sku",
  "product_variant.product.id",
  "product_variant.product.title",
  "product_variant.product.status",
  "product_variant.product.thumbnail",
  "product_variant.price_set.prices.id",
  "product_variant.price_set.prices.amount",
  "product_variant.price_set.prices.currency_code",
  "product_variant.price_set.prices.min_quantity",
  "product_variant.price_set.prices.max_quantity",
  "product_variant.price_set.prices.rules_count",
]

/**
 * Tutte le righe prezzo delle varianti CJ. Il catalogo CJ è di qualche
 * centinaio di varianti: si carica intero (massimo 5000) e si filtra in memoria,
 * perché la ricerca per titolo passa per il collegamento con i prodotti Medusa.
 */
export const loadPricingRows = async (container: MedusaContainer, s: PricingSettings): Promise<CjPricingRow[]> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cj_variant", fields: FIELDS, pagination: { take: 5000, skip: 0 } })
  return (data as unknown as GraphVariant[]).filter((v) => v.product_variant).map((v) => toPricingRow(v, s))
}
