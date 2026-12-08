import type { CreateLineItemAdjustmentDTO, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { BUNDLE_MODULE } from "../../../modules/bundle"
import type BundleModuleService from "../../../modules/bundle/service"
import { STORE_SETTINGS_MODULE } from "../../../modules/store-settings"
import type StoreSettingsModuleService from "../../../modules/store-settings/service"
import {
  bundleGroupOf,
  isBundleAdjustment,
  planBundleAdjustments,
  taxRateOf,
  type BundleAdjustmentPlan,
  type BundleForCart,
  type CartItemLike,
} from "../../../utils/bundle/cart"
import { DEFAULT_STORE_FLAGS } from "../../../utils/store-settings"
import { floorFor, loadVariantFloorInputs } from "../../cj/helpers/margin-data"

/**
 * Sconto dei bundle nel carrello: legge carrello, bundle e pavimenti CJ,
 * pianifica le rettifiche (utils/bundle/cart.ts) e scrive solo la differenza.
 * Chiamata dall'hook beforeRefreshingPaymentCollection di refreshCartItemsWorkflow
 * (src/workflows/hooks/cart-margin-protection.ts), dentro il lock del carrello.
 */

type GraphAdjustment = {
  id: string
  code: string | null
  amount: number | string
  is_tax_inclusive: boolean | null
  description: string | null
  provider_id: string | null
  metadata: Record<string, unknown> | null
  item_id?: string | null
}

type GraphCart = {
  id: string
  currency_code: string
  items?: ({
    id: string
    variant_id: string | null
    product_id: string | null
    quantity: number | string
    unit_price: number | string
    is_tax_inclusive: boolean | null
    metadata: Record<string, unknown> | null
    tax_lines?: ({ rate: number | string | null } | null)[] | null
    adjustments?: (GraphAdjustment | null)[] | null
  } | null)[]
}

/** Stato precedente per la compensazione: rettifiche tolte e create. */
export type BundleAdjustmentSnapshot = { removed_ids: string[]; created_ids: string[] }

export type ApplyBundleResult = { plan: BundleAdjustmentPlan | null; previous: BundleAdjustmentSnapshot }

const CART_FIELDS = [
  "id",
  "currency_code",
  "items.id",
  "items.variant_id",
  "items.product_id",
  "items.quantity",
  "items.unit_price",
  "items.is_tax_inclusive",
  "items.metadata",
  "items.tax_lines.rate",
  "items.adjustments.id",
  "items.adjustments.code",
  "items.adjustments.amount",
  "items.adjustments.is_tax_inclusive",
  "items.adjustments.description",
  "items.adjustments.provider_id",
  "items.adjustments.metadata",
]

const bundlesEnabled = async (container: MedusaContainer): Promise<boolean> => {
  try {
    return (await container.resolve<StoreSettingsModuleService>(STORE_SETTINGS_MODULE).getFlags()).bundles_enabled
  } catch {
    return DEFAULT_STORE_FLAGS.bundles_enabled
  }
}

/** Bundle (con articoli) per id; quelli cancellati non ci sono. */
export const loadBundlesForCart = async (container: MedusaContainer, ids: string[]): Promise<Map<string, BundleForCart>> => {
  const unique = [...new Set(ids.filter(Boolean))]
  if (!unique.length) return new Map()
  const service = container.resolve<BundleModuleService>(BUNDLE_MODULE)
  const rows = await service.listBundles({ id: unique }, { relations: ["items"] })
  return new Map(
    rows.map((b) => [
      b.id,
      {
        id: b.id,
        title: b.title,
        active: b.active,
        discount_type: b.discount_type,
        discount_value: Number(b.discount_value),
        currency_code: b.currency_code,
        starts_at: b.starts_at,
        ends_at: b.ends_at,
        items: (b.items ?? []).map((i) => ({
          id: i.id,
          product_id: i.product_id,
          variant_id: i.variant_id,
          quantity: i.quantity,
        })),
      },
    ])
  )
}

export const applyBundleAdjustments = async (container: MedusaContainer, cartId: string): Promise<ApplyBundleResult> => {
  const previous: BundleAdjustmentSnapshot = { removed_ids: [], created_ids: [] }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: CART_FIELDS, filters: { id: cartId } })
  const cart = (data as unknown as GraphCart[])[0]
  const rawItems = (cart?.items ?? []).filter((i): i is NonNullable<typeof i> => !!i)

  const items: CartItemLike[] = rawItems.map((i) => ({
    id: i.id,
    variant_id: i.variant_id,
    product_id: i.product_id,
    quantity: Number(i.quantity),
    unit_price: Number(i.unit_price),
    is_tax_inclusive: i.is_tax_inclusive,
    tax_rate: taxRateOf((i.tax_lines ?? []).filter((t): t is { rate: number | string | null } => !!t)),
    metadata: i.metadata,
    adjustments: (i.adjustments ?? [])
      .filter((a): a is GraphAdjustment => !!a)
      .map((a) => ({ ...a, amount: Number(a.amount) })),
  }))

  // Carrello senza bundle: nessuna lettura in più (gira a ogni modifica del carrello).
  const hasGroups = items.some((i) => bundleGroupOf(i))
  const hasAdjustments = items.some((i) => (i.adjustments ?? []).some(isBundleAdjustment))
  if (!cart || (!hasGroups && !hasAdjustments)) return { plan: null, previous }

  const groupItems = items.filter((i) => bundleGroupOf(i))
  const [enabled, bundles, floorInputs] = await Promise.all([
    bundlesEnabled(container),
    loadBundlesForCart(
      container,
      groupItems.map((i) => String(i.metadata?.bundle_id ?? ""))
    ),
    loadVariantFloorInputs(
      container,
      groupItems.map((i) => i.variant_id ?? "")
    ),
  ])

  // Pavimento lordo per pezzo con l'aliquota della riga (stessa formula della protezione margini).
  const floors = new Map<string, number | null>()
  for (const line of groupItems) {
    const input = line.variant_id ? floorInputs.get(line.variant_id) : undefined
    if (input) floors.set(line.variant_id!, floorFor(input, line.tax_rate || input.settings.vat_rate))
  }

  const plan = planBundleAdjustments({ items, bundles, currency_code: cart.currency_code, enabled, floors })
  if (plan.unchanged) return { plan, previous }

  const cartModule = container.resolve(Modules.CART)
  if (plan.to_remove.length) {
    await cartModule.softDeleteLineItemAdjustments(plan.to_remove)
    previous.removed_ids = plan.to_remove
  }
  if (plan.to_create.length) {
    // code nullo (il ricalcolo delle promozioni non la tocca) e metadata: il tipo
    // CreateLineItemAdjustmentDTO non li prevede, il modello sì.
    const created = await cartModule.addLineItemAdjustments(plan.to_create as unknown as CreateLineItemAdjustmentDTO[])
    previous.created_ids = created.map((a) => a.id)
  }
  return { plan, previous }
}

/** Compensazione: toglie le rettifiche create e ripristina quelle tolte. */
export const restoreBundleAdjustments = async (container: MedusaContainer, previous: BundleAdjustmentSnapshot | null | undefined) => {
  if (!previous) return
  const cartModule = container.resolve(Modules.CART)
  if (previous.created_ids.length) await cartModule.deleteLineItemAdjustments(previous.created_ids)
  if (previous.removed_ids.length) await cartModule.restoreLineItemAdjustments(previous.removed_ids)
}

/**
 * Versione per l'hook del carrello: un errore non deve mai bloccare il carrello
 * o il checkout (lo sconto bundle manca, il carrello resta valido).
 */
export const applyBundleAdjustmentsSafely = async (container: MedusaContainer, cartId: string): Promise<ApplyBundleResult> => {
  try {
    return await applyBundleAdjustments(container, cartId)
  } catch (e) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[bundle] carrello ${cartId}: sconto bundle non aggiornato (${e instanceof Error ? e.message : String(e)})`)
    return { plan: null, previous: { removed_ids: [], created_ids: [] } }
  }
}
