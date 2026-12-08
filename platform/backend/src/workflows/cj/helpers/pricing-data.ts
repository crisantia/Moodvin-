import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import { basePriceEur, type PriceLike } from "../../../utils/cj/price-rows"
import {
  b2bPriceFromB2c,
  landedCostEur,
  marginBreakdown,
  resolveCategoryRule,
  retailPriceFromRule,
  type CategoryNode,
  type CategoryPricingRule,
  type CategoryRuleOverride,
  type MarginBreakdown,
  type PriceSource,
  type PricingSettings,
} from "../../../utils/cj/pricing"

/** Listino Medusa con i prezzi B2B dei prodotti CJ (riconosciuto dai metadata). */
export const B2B_PRICE_LIST_TITLE = "Zampilo B2B · prodotti CJ"
export const B2B_PRICE_LIST_METADATA_KEY = "cj_b2b"
/** Gruppo clienti delle aziende: il listino vale per questo gruppo e per i gruppi delle aziende. */
export const B2B_CUSTOMER_GROUP_NAME = "Zampilo B2B"

export type PricingContext = {
  global: PricingSettings
  rules: (CategoryPricingRule & { id: string })[]
  categories: (CategoryNode & { name: string })[]
  b2b_price_list_id: string | null
}

export const findB2bPriceListId = async (container: MedusaContainer): Promise<string | null> => {
  const pricing = container.resolve(Modules.PRICING)
  const lists = await pricing.listPriceLists({}, { select: ["id", "metadata"], take: 1000 })
  return lists.find((l) => (l.metadata as Record<string, unknown> | null)?.[B2B_PRICE_LIST_METADATA_KEY] === true)?.id ?? null
}

export const loadPricingContext = async (container: MedusaContainer): Promise<PricingContext> => {
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [global, rules, { data: categories }, b2b] = await Promise.all([
    cj.getPricingSettings(),
    cj.listCjCategoryPricingRules({}, { take: 1000 }),
    query.graph({ entity: "product_category", fields: ["id", "name", "parent_category_id"], pagination: { take: 5000, skip: 0 } }),
    findB2bPriceListId(container),
  ])
  return {
    global,
    rules: rules.map((r) => ({
      id: r.id,
      category_id: r.category_id,
      active: r.active,
      settings: (r.settings ?? {}) as CategoryRuleOverride,
    })),
    categories: categories.map((c) => ({ id: c.id, name: c.name, parent_category_id: c.parent_category_id ?? null })),
    b2b_price_list_id: b2b,
  }
}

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
  price_set_id: string | null
  category_ids: string[]
  cost_usd: number
  shipping_usd: number | null
  shipping_logistic: string | null
  shipping_checked_at: string | null
  landed_cost_eur: number
  price_eur: number | null
  manual_price: boolean
  /** Origine del prezzo: manuale, regola di categoria o globale. */
  source: PriceSource
  category_rule: { category_id: string; name: string; settings: CategoryRuleOverride } | null
  margin: MarginBreakdown | null
  /** Prezzo suggerito dalla regola (categoria o globale), ignorando il prezzo manuale. */
  rule_price_eur: number
  /** Prezzo B2B attuale nel listino aziende, e quello atteso con le regole. */
  b2b_price_eur: number | null
  b2b_target_eur: number | null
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
  manual_price: boolean | null
  product?: { name?: string | null } | null
  product_variant?: {
    id: string
    title?: string | null
    sku?: string | null
    product?: {
      id: string
      title?: string | null
      status?: string | null
      thumbnail?: string | null
      categories?: ({ id: string } | null)[] | null
    } | null
    price_set?: { id: string; prices?: (PriceLike | null)[] | null } | null
  } | null
}

const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v))

export const toPricingRow = (v: GraphVariant, ctx: PricingContext, b2bBySet: Map<string, number> = new Map()): CjPricingRow => {
  const cost = num(v.cost_usd) ?? 0
  const shipping = num(v.shipping_usd)
  const pv = v.product_variant ?? null
  const price = basePriceEur(pv?.price_set?.prices)
  const categoryIds = (pv?.product?.categories ?? []).filter(Boolean).map((c) => c!.id)
  const category = resolveCategoryRule(categoryIds, ctx.categories, ctx.rules, ctx.global)
  const s = category?.settings ?? ctx.global
  const manual = !!v.manual_price && price !== null
  const rulePrice = retailPriceFromRule(cost, shipping, s)
  const rule = category ? ctx.rules.find((r) => r.category_id === category.category_id) : null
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
    price_set_id: pv?.price_set?.id ?? null,
    category_ids: categoryIds,
    cost_usd: cost,
    shipping_usd: shipping,
    shipping_logistic: v.shipping_logistic ?? null,
    shipping_checked_at: v.shipping_checked_at ? new Date(v.shipping_checked_at).toISOString() : null,
    landed_cost_eur: landedCostEur(cost, shipping, s),
    price_eur: price,
    manual_price: manual,
    source: manual ? "manual" : category ? `category:${category.category_id}` : "global",
    category_rule:
      category && rule
        ? {
            category_id: category.category_id,
            name: ctx.categories.find((c) => c.id === category.category_id)?.name ?? category.category_id,
            settings: rule.settings,
          }
        : null,
    margin: price === null ? null : marginBreakdown(price, cost, shipping, s),
    rule_price_eur: rulePrice,
    b2b_price_eur: pv?.price_set?.id ? b2bBySet.get(pv.price_set.id) ?? null : null,
    b2b_target_eur: price === null || !(s.b2b_discount_percent > 0) ? null : b2bPriceFromB2c(price, cost, shipping, s),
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
  "manual_price",
  "product.name",
  "product_variant.id",
  "product_variant.title",
  "product_variant.sku",
  "product_variant.product.id",
  "product_variant.product.title",
  "product_variant.product.status",
  "product_variant.product.thumbnail",
  "product_variant.product.categories.id",
  "product_variant.price_set.id",
  "product_variant.price_set.prices.id",
  "product_variant.price_set.prices.amount",
  "product_variant.price_set.prices.currency_code",
  "product_variant.price_set.prices.min_quantity",
  "product_variant.price_set.prices.max_quantity",
  "product_variant.price_set.prices.rules_count",
  "product_variant.price_set.prices.price_list_id",
]

/** Prezzi EUR del listino B2B per price set (letti dal modulo prezzi). */
const loadB2bPrices = async (container: MedusaContainer, listId: string | null): Promise<Map<string, number>> => {
  if (!listId) return new Map()
  const pricing = container.resolve(Modules.PRICING)
  const prices = await pricing.listPrices({ price_list_id: [listId], currency_code: "eur" }, { take: null as unknown as number })
  return new Map(prices.map((p) => [p.price_set_id as string, Number(p.amount)]))
}

/**
 * Righe prezzo delle varianti CJ collegate a una variante del negozio. Il
 * catalogo CJ è di qualche centinaio di varianti: si carica intero (massimo
 * 5000) e si filtra in memoria, perché titoli e categorie stanno nel modulo
 * prodotti, raggiunto tramite il collegamento.
 */
export const loadPricingRows = async (
  container: MedusaContainer,
  ctx?: PricingContext,
  filter?: { variant_ids?: string[]; product_ids?: string[] }
): Promise<CjPricingRow[]> => {
  const context = ctx ?? (await loadPricingContext(container))
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data }, b2bBySet] = await Promise.all([
    query.graph({ entity: "cj_variant", fields: FIELDS, pagination: { take: 5000, skip: 0 } }),
    loadB2bPrices(container, context.b2b_price_list_id),
  ])
  const variantIds = filter?.variant_ids ? new Set(filter.variant_ids) : null
  const productIds = filter?.product_ids ? new Set(filter.product_ids) : null
  return (data as unknown as GraphVariant[])
    .filter((v) => v.product_variant)
    .filter((v) => !variantIds || variantIds.has(v.product_variant!.id))
    .filter((v) => !productIds || productIds.has(v.product_variant!.product?.id ?? ""))
    .map((v) => toPricingRow(v, context, b2bBySet))
}
