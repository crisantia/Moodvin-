import type { MedusaContainer } from "@medusajs/framework/types"
import {
  calculateAmountsWithTax,
  ContainerRegistrationKeys,
  getVariantAvailability,
  Modules,
  QueryContext,
} from "@medusajs/framework/utils"
import { lineRoom } from "../../../utils/bundle/cart"
import { computeBundlePricing, projectBundlePricing, type BundlePricing } from "../../../utils/bundle/pricing"
import { bundleAppliesToCurrency, isBundleLive } from "../../../utils/bundle/rules"
import { floorFor, loadVariantFloorInputs } from "../../../workflows/cj/helpers/margin-data"

/**
 * Bundle per lo storefront: prodotti, variante proposta e conti già fatti
 * (lordo e netto) con le stesse funzioni del carrello, pavimento CJ compreso.
 */

export type StoreBundlePrice = {
  calculated_amount: number
  calculated_amount_with_tax: number
  calculated_amount_without_tax: number
  is_calculated_price_tax_inclusive: boolean
  currency_code: string
}

export type StoreBundleItem = {
  id: string
  is_main: boolean
  quantity: number
  product: { id: string; title: string; handle: string; thumbnail: string | null }
  variant: { id: string; title: string | null; price: StoreBundlePrice }
}

export type StoreBundle = {
  id: string
  title: string
  discount_type: "percentage" | "fixed"
  discount_value: number
  currency_code: string
  items: StoreBundleItem[]
  /** Conti con tutti gli articoli: lordo (privati) e netto (aziende). */
  pricing: { gross: BundlePricing; net: BundlePricing; capped: boolean }
}

type GraphVariant = {
  id: string
  title: string | null
  manage_inventory: boolean | null
  allow_backorder: boolean | null
  calculated_price?: {
    calculated_amount: number | null
    is_calculated_price_tax_inclusive: boolean | null
    currency_code: string | null
  } | null
}

type GraphProduct = {
  id: string
  title: string
  handle: string
  thumbnail: string | null
  status: string
  type_id: string | null
  sales_channels?: ({ id: string } | null)[] | null
  variants?: (GraphVariant | null)[] | null
}

type BundleRow = {
  id: string
  title: string
  active: boolean
  discount_type: "percentage" | "fixed"
  discount_value: number | string
  currency_code: string
  starts_at: Date | null
  ends_at: Date | null
  items?: ({ id: string; product_id: string; variant_id: string | null; quantity: number; position: number; is_main: boolean } | null)[] | null
}

export type StoreBundleContext = {
  region_id: string
  country_code?: string
  customer_id?: string | null
  sales_channel_ids: string[]
}

export const loadStoreBundles = async (
  container: MedusaContainer,
  bundles: BundleRow[],
  ctx: StoreBundleContext
): Promise<StoreBundle[]> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code", "automatic_taxes"],
    filters: { id: ctx.region_id },
  })
  const region = regions[0] as { id: string; currency_code: string; automatic_taxes: boolean } | undefined
  if (!region) return []

  const live = bundles.filter((b) => isBundleLive(b) && bundleAppliesToCurrency(b, region.currency_code))
  if (!live.length) return []

  // Contesto prezzi come la rotta prodotti di Medusa: region, valuta e gruppi del cliente.
  let groups: { id: string }[] | undefined
  if (ctx.customer_id) {
    const { data } = await query.graph({
      entity: "customer_group",
      fields: ["id"],
      filters: { customers: { id: ctx.customer_id } } as Record<string, unknown>,
    })
    groups = (data as { id: string }[]).map((g) => ({ id: g.id }))
  }

  const productIds = [...new Set(live.flatMap((b) => (b.items ?? []).filter(Boolean).map((i) => i!.product_id)))]
  const { data: productData } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "handle",
      "thumbnail",
      "status",
      "type_id",
      "sales_channels.id",
      "variants.id",
      "variants.title",
      "variants.manage_inventory",
      "variants.allow_backorder",
      "variants.calculated_price.*",
    ],
    filters: { id: productIds },
    context: {
      variants: {
        calculated_price: QueryContext({
          region_id: region.id,
          currency_code: region.currency_code,
          ...(groups ? { customer: { groups } } : {}),
        }),
      },
    },
  })
  const products = new Map(
    (productData as unknown as GraphProduct[])
      .filter((p) => p.status === "published")
      .filter(
        (p) => !ctx.sales_channel_ids.length || (p.sales_channels ?? []).some((s) => s && ctx.sales_channel_ids.includes(s.id))
      )
      .map((p) => [p.id, p])
  )

  const allVariants = [...products.values()].flatMap((p) => (p.variants ?? []).filter((v): v is GraphVariant => !!v))
  const availability = ctx.sales_channel_ids[0]
    ? await getVariantAvailability(query, { variant_ids: allVariants.map((v) => v.id), sales_channel_id: ctx.sales_channel_ids[0] })
    : {}
  const purchasable = (v: GraphVariant) =>
    !v.manage_inventory || !!v.allow_backorder || (availability[v.id]?.availability ?? 0) > 0

  // Aliquote del paese (come wrapProductsWithTaxPrices di Medusa).
  const taxRates = new Map<string, { rate: number }[]>()
  if (region.automatic_taxes && ctx.country_code) {
    const tax = container.resolve(Modules.TAX)
    const lines = await tax.getTaxLines(
      [...products.values()].flatMap((p) =>
        (p.variants ?? [])
          .filter((v): v is GraphVariant => !!v?.calculated_price)
          .map((v) => ({
            id: v.id,
            product_id: p.id,
            product_type_id: p.type_id ?? undefined,
            quantity: 1,
            unit_price: Number(v.calculated_price!.calculated_amount ?? 0),
            currency_code: region.currency_code,
          }))
      ),
      { address: { country_code: ctx.country_code } }
    )
    for (const l of lines as { line_item_id?: string; rate: number }[]) {
      if (!l.line_item_id) continue
      taxRates.set(l.line_item_id, [...(taxRates.get(l.line_item_id) ?? []), { rate: Number(l.rate) }])
    }
  }

  const priceOf = (v: GraphVariant): StoreBundlePrice | null => {
    const cp = v.calculated_price
    if (!cp || cp.calculated_amount === null || cp.calculated_amount === undefined) return null
    const amount = Number(cp.calculated_amount)
    const inclusive = !!cp.is_calculated_price_tax_inclusive
    const { priceWithTax, priceWithoutTax } = calculateAmountsWithTax({
      taxLines: taxRates.get(v.id) ?? [],
      amount,
      includesTax: inclusive,
    })
    return {
      calculated_amount: amount,
      calculated_amount_with_tax: priceWithTax,
      calculated_amount_without_tax: priceWithoutTax,
      is_calculated_price_tax_inclusive: inclusive,
      currency_code: region.currency_code,
    }
  }

  const floorInputs = await loadVariantFloorInputs(container, allVariants.map((v) => v.id))

  const out: StoreBundle[] = []
  for (const b of live) {
    const items: StoreBundleItem[] = []
    for (const item of [...(b.items ?? [])].filter(Boolean).sort((x, y) => Number(y!.is_main) - Number(x!.is_main) || x!.position - y!.position)) {
      const product = products.get(item!.product_id)
      if (!product) break
      // Variante fissa, altrimenti la più economica acquistabile.
      const candidates = (product.variants ?? [])
        .filter((v): v is GraphVariant => !!v)
        .filter((v) => (item!.variant_id ? v.id === item!.variant_id : true))
        .filter(purchasable)
        .map((v) => ({ v, price: priceOf(v) }))
        .filter((c): c is { v: GraphVariant; price: StoreBundlePrice } => !!c.price)
        .sort((x, y) => x.price.calculated_amount - y.price.calculated_amount)
      const chosen = candidates[0]
      if (!chosen) break
      items.push({
        id: item!.id,
        is_main: item!.is_main,
        quantity: item!.quantity,
        product: { id: product.id, title: product.title, handle: product.handle, thumbnail: product.thumbnail },
        variant: { id: chosen.v.id, title: chosen.v.title, price: chosen.price },
      })
    }
    // Un articolo non disponibile → il bundle non si propone.
    if (items.length !== (b.items ?? []).filter(Boolean).length) continue

    // Conti nella base del prezzo (come il carrello), poi lordo e netto.
    const floors = new Map<string, number | null>()
    const lines = items.map((i) => {
      const rate = (taxRates.get(i.variant.id) ?? []).reduce((s, t) => s + t.rate, 0) / 100
      const fi = floorInputs.get(i.variant.id)
      if (fi) floors.set(i.variant.id, floorFor(fi, rate || fi.settings.vat_rate))
      const line = {
        id: i.id,
        variant_id: i.variant.id,
        quantity: i.quantity,
        unit_price: i.variant.price.calculated_amount,
        is_tax_inclusive: i.variant.price.is_calculated_price_tax_inclusive,
        tax_rate: rate,
        adjustments: [],
      }
      return {
        key: i.id,
        unit_amount: line.unit_price,
        quantity: i.quantity,
        max_discount: lineRoom(line, floors, region.currency_code),
      }
    })
    const basis = computeBundlePricing(lines, { type: b.discount_type, value: Number(b.discount_value) }, 1)
    const sub = (pick: (p: StoreBundlePrice) => number) =>
      Object.fromEntries(items.map((i) => [i.id, Math.round(pick(i.variant.price) * i.quantity * 100) / 100]))
    out.push({
      id: b.id,
      title: b.title,
      discount_type: b.discount_type,
      discount_value: Number(b.discount_value),
      currency_code: region.currency_code,
      items,
      pricing: {
        gross: projectBundlePricing(basis, sub((p) => p.calculated_amount_with_tax)),
        net: projectBundlePricing(basis, sub((p) => p.calculated_amount_without_tax)),
        capped: basis.capped,
      },
    })
  }
  return out
}
