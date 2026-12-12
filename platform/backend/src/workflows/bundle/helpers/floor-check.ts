import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { basePriceEur, type PriceLike } from "../../../utils/cj/price-rows"
import { checkBundleFloors, type FloorCheckResult } from "../../../utils/bundle/floor-check"
import type { BundleDiscount } from "../../../utils/bundle/pricing"
import { floorFor, loadVariantFloorInputs } from "../../cj/helpers/margin-data"

export type FloorCheckItemInput = { product_id: string; variant_id?: string | null; quantity?: number | null }

export type FloorCheckRow = {
  index: number
  product_id: string
  variant_id: string
  variant_title: string | null
  product_title: string | null
  price_eur: number | null
  is_cj: boolean
}

type GraphProduct = {
  id: string
  title: string | null
  variants?: ({ id: string; title: string | null; price_set?: { prices?: (PriceLike | null)[] | null } | null } | null)[] | null
}

/**
 * Controllo pavimento di un bundle in modifica (Admin). Prezzo base EUR (IVA
 * inclusa) delle varianti; se l'articolo non fissa la variante si controllano
 * tutte e si mostra la peggiore (quella con lo sconto più vicino al pavimento).
 */
export const loadBundleFloorCheck = async (
  container: MedusaContainer,
  items: FloorCheckItemInput[],
  discount: BundleDiscount
): Promise<{ rows: FloorCheckRow[]; check: FloorCheckResult }> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "variants.id",
      "variants.title",
      "variants.price_set.prices.amount",
      "variants.price_set.prices.currency_code",
      "variants.price_set.prices.min_quantity",
      "variants.price_set.prices.max_quantity",
      "variants.price_set.prices.rules_count",
      "variants.price_set.prices.price_list_id",
    ],
    filters: { id: [...new Set(items.map((i) => i.product_id))] },
  })
  const products = new Map((data as unknown as GraphProduct[]).map((p) => [p.id, p]))
  const allVariantIds = items.flatMap((i) =>
    i.variant_id ? [i.variant_id] : (products.get(i.product_id)?.variants ?? []).filter(Boolean).map((v) => v!.id)
  )
  const floorInputs = await loadVariantFloorInputs(container, allVariantIds)

  // Per ogni articolo, la variante più a rischio: margine (prezzo − pavimento) più basso.
  const rows: FloorCheckRow[] = []
  const lines = items.map((item, index) => {
    const product = products.get(item.product_id)
    const candidates = (product?.variants ?? [])
      .filter((v): v is NonNullable<typeof v> => !!v)
      .filter((v) => !item.variant_id || v.id === item.variant_id)
      .map((v) => {
        const price = basePriceEur(v.price_set?.prices)
        const input = floorInputs.get(v.id)
        const floor = input ? floorFor(input) : undefined
        return { v, price, floor }
      })
    const worst =
      candidates.sort((a, b) => {
        const ra = a.floor === undefined ? Infinity : (a.price ?? 0) - (a.floor ?? Infinity)
        const rb = b.floor === undefined ? Infinity : (b.price ?? 0) - (b.floor ?? Infinity)
        return ra - rb
      })[0] ?? null
    rows.push({
      index,
      product_id: item.product_id,
      variant_id: worst?.v.id ?? item.variant_id ?? "",
      variant_title: worst?.v.title ?? null,
      product_title: product?.title ?? null,
      price_eur: worst?.price ?? null,
      is_cj: worst?.floor !== undefined && worst !== null,
    })
    return {
      key: String(index),
      unit_amount: worst?.price ?? 0,
      quantity: Math.max(1, Math.floor(item.quantity ?? 1)),
      floor_unit: worst ? worst.floor : undefined,
    }
  })
  return { rows, check: checkBundleFloors(lines, discount) }
}
