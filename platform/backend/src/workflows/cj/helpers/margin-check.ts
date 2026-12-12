import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  floorUnitGrossEur,
  matchesPromotionRules,
  worstCaseUnitPrice,
  type ProductFacts,
  type PromotionRuleLike,
  type PromotionShape,
  type WorstCase,
} from "../../../utils/cj/margin-floor"
import { resolveCategoryRule, type PricingSettings } from "../../../utils/cj/pricing"
import { loadPricingContext, loadPricingRows, type CjPricingRow, type PricingContext } from "./pricing-data"

/**
 * Controlli di sola lettura per gli avvisi dell'Admin (rotta
 * GET /admin/cj/margin-check): listini saldi e promozioni confrontati con il
 * prezzo pavimento delle varianti CJ. Prezzi EUR IVA inclusa come nel negozio.
 */

const round2 = (v: number) => Math.round(v * 100) / 100

const settingsFor = (row: CjPricingRow, ctx: PricingContext): PricingSettings =>
  resolveCategoryRule(row.category_ids, ctx.categories, ctx.rules, ctx.global)?.settings ?? ctx.global

const floorOf = (row: CjPricingRow, ctx: PricingContext) => floorUnitGrossEur(row.cost_usd, row.shipping_usd, settingsFor(row, ctx))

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

const identity = (row: CjPricingRow, ctx: PricingContext): RowIdentity => ({
  variant_id: row.variant_id ?? "",
  product_id: row.product_id,
  product_title: row.product_title,
  variant_title: row.variant_title,
  sku: row.sku,
  thumbnail: row.thumbnail,
  base_price: row.price_eur,
  floor_price: floorOf(row, ctx),
})

type PriceRow = {
  price_set_id: string
  amount: number | string
  currency_code: string
  min_quantity?: number | string | null
  price_list_id?: string | null
}

// ---------------------------------------------------------------------------
// Listino (es. saldi Black Friday)
// ---------------------------------------------------------------------------

export type PriceListBreach = RowIdentity & { list_price: number; min_quantity: number | null; gap: number }

export const checkPriceList = async (container: MedusaContainer, priceListId: string) => {
  const pricing = container.resolve(Modules.PRICING)
  const [list] = await pricing.listPriceLists({ id: [priceListId] }, { select: ["id", "title", "type", "status", "starts_at", "ends_at"] })
  const ctx = await loadPricingContext(container)
  const [rows, prices] = await Promise.all([
    loadPricingRows(container, ctx),
    pricing.listPrices({ price_list_id: [priceListId] }, { take: null as unknown as number }) as Promise<PriceRow[]>,
  ])
  const bySet = new Map(rows.filter((r) => r.price_set_id).map((r) => [r.price_set_id as string, r]))

  let checked = 0
  const breaches: PriceListBreach[] = []
  for (const p of prices) {
    if ((p.currency_code ?? "").toLowerCase() !== "eur") continue
    const row = bySet.get(p.price_set_id)
    if (!row) continue
    checked++
    const id = identity(row, ctx)
    const amount = Number(p.amount)
    if (id.floor_price === null || amount < id.floor_price) {
      breaches.push({
        ...id,
        list_price: amount,
        min_quantity: p.min_quantity == null ? null : Number(p.min_quantity),
        gap: id.floor_price === null ? amount : round2(id.floor_price - amount),
      })
    }
  }
  breaches.sort((a, b) => b.gap - a.gap)
  return { price_list: list ?? null, checked, breaches }
}

// ---------------------------------------------------------------------------
// Promozione
// ---------------------------------------------------------------------------

type GraphRule = { attribute: string; operator: string; values?: ({ value: string } | null)[] | null }
type GraphPromotion = {
  id: string
  code: string | null
  type: "standard" | "buyget"
  status?: string | null
  is_automatic?: boolean | null
  application_method?: {
    type: "fixed" | "percentage"
    target_type: "items" | "order" | "shipping_methods"
    allocation?: string | null
    value: number | string
    currency_code?: string | null
    apply_to_quantity?: number | null
    buy_rules_min_quantity?: number | null
    target_rules?: (GraphRule | null)[] | null
    buy_rules?: (GraphRule | null)[] | null
  } | null
}

const toRules = (rules: (GraphRule | null)[] | null | undefined): PromotionRuleLike[] =>
  (rules ?? [])
    .filter((r): r is GraphRule => !!r)
    .map((r) => ({ attribute: r.attribute, operator: r.operator, values: (r.values ?? []).filter(Boolean).map((v) => v!.value) }))

/** Prezzo saldi più basso per price set tra i listini attivi oggi (EUR, prezzo per 1 pezzo). */
const activeSalePrices = async (container: MedusaContainer) => {
  const pricing = container.resolve(Modules.PRICING)
  const now = Date.now()
  const lists = (await pricing.listPriceLists({ status: ["active"] }, { select: ["id", "title", "starts_at", "ends_at"], take: 1000 })).filter(
    (l) => (!l.starts_at || new Date(l.starts_at).getTime() <= now) && (!l.ends_at || new Date(l.ends_at).getTime() >= now)
  )
  const out = new Map<string, { amount: number; price_list_id: string; title: string }>()
  if (!lists.length) return out
  const titles = new Map(lists.map((l) => [l.id, l.title]))
  const prices = (await pricing.listPrices({ price_list_id: lists.map((l) => l.id) }, { take: null as unknown as number })) as PriceRow[]
  for (const p of prices) {
    if ((p.currency_code ?? "").toLowerCase() !== "eur" || Number(p.min_quantity ?? 1) > 1 || !p.price_list_id) continue
    const amount = Number(p.amount)
    const cur = out.get(p.price_set_id)
    if (!cur || amount < cur.amount) out.set(p.price_set_id, { amount, price_list_id: p.price_list_id, title: titles.get(p.price_list_id) ?? "" })
  }
  return out
}

export type PromotionRisk = RowIdentity & {
  sale_price: number | null
  sale_price_list: string | null
  effective_price: number
  worst_unit_price: number
  scenario: WorstCase["scenario"]
  breach: boolean
  /** Il prezzo (base o saldi) è già sotto il pavimento prima della promozione. */
  below_floor_without_promotion: boolean
}

export const checkPromotion = async (container: MedusaContainer, promotionId: string) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "promotion",
    fields: [
      "id",
      "code",
      "type",
      "status",
      "is_automatic",
      "application_method.type",
      "application_method.target_type",
      "application_method.allocation",
      "application_method.value",
      "application_method.currency_code",
      "application_method.apply_to_quantity",
      "application_method.buy_rules_min_quantity",
      "application_method.target_rules.attribute",
      "application_method.target_rules.operator",
      "application_method.target_rules.values.value",
      "application_method.buy_rules.attribute",
      "application_method.buy_rules.operator",
      "application_method.buy_rules.values.value",
    ],
    filters: { id: promotionId },
  })
  const promotion = (data as unknown as GraphPromotion[])[0]
  const am = promotion?.application_method
  if (!promotion || !am) return { promotion: promotion ?? null, checked: 0, risks: [] as PromotionRisk[] }

  const ctx = await loadPricingContext(container)
  const [rows, sale] = await Promise.all([loadPricingRows(container, ctx), activeSalePrices(container)])

  // Dati prodotto per le regole (collezione, tipo, tag) non presenti nelle righe prezzo.
  const productIds = [...new Set(rows.map((r) => r.product_id).filter((id): id is string => !!id))]
  const { data: products } = productIds.length
    ? await query.graph({ entity: "product", fields: ["id", "collection_id", "type_id", "tags.id"], filters: { id: productIds } })
    : { data: [] }
  const productById = new Map(
    (products as { id: string; collection_id?: string | null; type_id?: string | null; tags?: ({ id: string } | null)[] | null }[]).map((p) => [p.id, p])
  )

  const targetRules = toRules(am.target_rules)
  const buyRules = toRules(am.buy_rules)
  const shape: Omit<PromotionShape, "in_buy_rules"> = {
    type: promotion.type,
    target_type: am.target_type,
    value_type: am.type,
    value: Number(am.value) || 0,
    apply_to_quantity: am.apply_to_quantity ?? null,
    buy_min_quantity: am.buy_rules_min_quantity ?? null,
  }

  let checked = 0
  const risks: PromotionRisk[] = []
  for (const row of rows) {
    if (!row.variant_id || row.price_eur === null) continue
    const p = row.product_id ? productById.get(row.product_id) : undefined
    const facts: ProductFacts = {
      product_id: row.product_id ?? "",
      variant_id: row.variant_id,
      category_ids: row.category_ids,
      collection_id: p?.collection_id ?? null,
      type_id: p?.type_id ?? null,
      tag_ids: (p?.tags ?? []).filter(Boolean).map((t) => t!.id),
    }
    const targeted = am.target_type === "order" || matchesPromotionRules(targetRules, facts)
    if (!targeted) continue

    const salePrice = row.price_set_id ? sale.get(row.price_set_id) : undefined
    const effective = salePrice && salePrice.amount < row.price_eur ? salePrice.amount : row.price_eur
    const worst = worstCaseUnitPrice({ ...shape, in_buy_rules: matchesPromotionRules(buyRules, facts) }, effective)
    if (!worst) continue
    checked++
    const id = identity(row, ctx)
    const breach = id.floor_price === null || worst.unit_price < id.floor_price
    if (!breach) continue
    risks.push({
      ...id,
      sale_price: salePrice?.amount ?? null,
      sale_price_list: salePrice?.title ?? null,
      effective_price: effective,
      worst_unit_price: worst.unit_price,
      scenario: worst.scenario,
      breach,
      below_floor_without_promotion: id.floor_price === null || effective < id.floor_price,
    })
  }
  risks.sort((a, b) => (b.floor_price ?? 0) - b.worst_unit_price - ((a.floor_price ?? 0) - a.worst_unit_price))
  return { promotion, checked, risks }
}
