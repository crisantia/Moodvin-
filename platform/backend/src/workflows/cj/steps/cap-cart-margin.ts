import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { capLineDiscount, marginCappedMetadata } from "../../../utils/cj/margin-floor"
import { floorFor, isMarginProtectionOn, loadVariantFloorInputs } from "../helpers/margin-data"

/**
 * Protezione del margine nel carrello: limita le rettifiche promozionali
 * (line_item_adjustments) sulle righe CJ in modo che
 * unit_price × qty − sconti ≥ pavimento × qty, e annota la riga con
 * metadata.margin_capped. Non cambia mai il prezzo unitario (listini saldi
 * compresi) e non blocca mai il checkout: in caso di errore si lascia il
 * carrello com'è e si scrive nel log.
 *
 * Idempotente: Medusa ricrea da zero le rettifiche a ogni ricalcolo delle
 * promozioni, quindi a ogni passaggio si limita il valore "pieno"; su
 * rettifiche già limitate non si scrive nulla.
 */

export const MARGIN_CAPPED_KEY = "margin_capped"

type CartGraph = {
  id: string
  items?: ({
    id: string
    variant_id: string | null
    unit_price: number | string
    quantity: number | string
    is_tax_inclusive: boolean | null
    metadata: Record<string, unknown> | null
    tax_lines?: ({ rate: number | string | null } | null)[] | null
    adjustments?: ({ id: string; amount: number | string; is_tax_inclusive: boolean | null; code: string | null } | null)[] | null
  } | null)[]
}

export type CartMarginSnapshot = {
  adjustments: { id: string; item_id: string; amount: number }[]
  items: { id: string; metadata: Record<string, unknown> | null }[]
}

export type CapCartMarginResult = {
  enabled: boolean
  capped_items: { item_id: string; variant_id: string; floor_unit: number | null; max_discount: number; original_discount: number }[]
  price_below_floor_items: string[]
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** Applica il limite; restituisce il risultato e lo stato precedente (per la compensazione). */
export const applyCartMarginCap = async (
  container: MedusaContainer,
  cartId: string
): Promise<{ result: CapCartMarginResult; previous: CartMarginSnapshot }> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const cartModule = container.resolve(Modules.CART)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const enabled = await isMarginProtectionOn(container)
  const result: CapCartMarginResult = { enabled, capped_items: [], price_below_floor_items: [] }
  const previous: CartMarginSnapshot = { adjustments: [], items: [] }

  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "items.id",
      "items.variant_id",
      "items.unit_price",
      "items.quantity",
      "items.is_tax_inclusive",
      "items.metadata",
      "items.tax_lines.rate",
      "items.adjustments.id",
      "items.adjustments.amount",
      "items.adjustments.is_tax_inclusive",
      "items.adjustments.code",
    ],
    filters: { id: cartId },
  })
  const cart = (data as unknown as CartGraph[])[0]
  const items = (cart?.items ?? []).filter((i): i is NonNullable<typeof i> => !!i)
  if (!items.length) return { result, previous }

  const floors = enabled
    ? await loadVariantFloorInputs(
        container,
        items.map((i) => i.variant_id ?? "")
      )
    : new Map()

  const adjustmentUpdates: { id: string; item_id: string; amount: number }[] = []
  const metadataUpdates: { id: string; metadata: Record<string, unknown> }[] = []

  for (const item of items) {
    const current = item.metadata ?? {}
    const floorInput = item.variant_id ? floors.get(item.variant_id) : undefined
    let wanted: Record<string, unknown> | null = null

    if (floorInput) {
      const taxLines = (item.tax_lines ?? []).filter((t): t is { rate: number | string | null } => !!t)
      const taxRate = taxLines.length
        ? taxLines.reduce((sum, t) => sum + (Number(t.rate) || 0), 0) / 100
        : floorInput.settings.vat_rate
      const adjustments = (item.adjustments ?? []).filter((a): a is NonNullable<typeof a> => !!a)
      const r = capLineDiscount({
        unit_price: Number(item.unit_price),
        quantity: Number(item.quantity),
        is_tax_inclusive: !!item.is_tax_inclusive,
        tax_rate: taxRate,
        floor_unit_gross: floorFor(floorInput, taxRate),
        adjustments: adjustments.map((a) => ({ id: a.id, amount: Number(a.amount), is_tax_inclusive: a.is_tax_inclusive, code: a.code })),
      })
      if (r.price_below_floor) result.price_below_floor_items.push(item.id)
      if (r.capped) {
        for (const a of r.adjustments) {
          if (a.capped_amount !== a.amount) {
            adjustmentUpdates.push({ id: a.id, item_id: item.id, amount: a.capped_amount })
            previous.adjustments.push({ id: a.id, item_id: item.id, amount: a.amount })
          }
        }
        result.capped_items.push({
          item_id: item.id,
          variant_id: floorInput.variant_id,
          floor_unit: r.floor_unit,
          max_discount: r.max_discount,
          original_discount: r.current_discount,
        })
      }
      wanted = marginCappedMetadata(r)
      // Le rettifiche già limitate in un passaggio precedente non risultano "da limitare":
      // si conserva l'annotazione finché lo sconto resta al massimo ammesso.
      if (!wanted && current[MARGIN_CAPPED_KEY] && r.current_discount > 0 && r.current_discount >= r.max_discount) {
        wanted = current[MARGIN_CAPPED_KEY] as Record<string, unknown>
      }
    }

    if (!sameJson(current[MARGIN_CAPPED_KEY], wanted)) {
      const next = { ...current }
      if (wanted) next[MARGIN_CAPPED_KEY] = wanted
      else delete next[MARGIN_CAPPED_KEY]
      metadataUpdates.push({ id: item.id, metadata: next })
      previous.items.push({ id: item.id, metadata: item.metadata })
    }
  }

  if (adjustmentUpdates.length) {
    await cartModule.upsertLineItemAdjustments(adjustmentUpdates)
  }
  for (const u of metadataUpdates) {
    await cartModule.updateLineItems(u.id, { metadata: u.metadata })
  }
  if (result.capped_items.length) {
    logger.info(
      `[margin-protection] carrello ${cartId}: sconti limitati su ${result.capped_items.length} righe CJ (${result.capped_items
        .map((c) => `${c.item_id} max ${c.max_discount.toFixed(2)} invece di ${c.original_discount.toFixed(2)}`)
        .join(", ")})`
    )
  }
  return { result, previous }
}

/** Compensazione: rimette importi e metadata com'erano prima del limite. */
export const restoreCartMarginCap = async (container: MedusaContainer, previous: CartMarginSnapshot | null | undefined) => {
  if (!previous) return
  const cartModule = container.resolve(Modules.CART)
  if (previous.adjustments.length) {
    await cartModule.upsertLineItemAdjustments(previous.adjustments)
  }
  for (const i of previous.items) {
    await cartModule.updateLineItems(i.id, { metadata: i.metadata ?? {} })
  }
}

/**
 * Versione "sicura" per gli hook del carrello: un errore non deve mai fermare
 * l'aggiornamento del carrello o il checkout.
 */
export const applyCartMarginCapSafely = async (
  container: MedusaContainer,
  cartId: string
): Promise<{ result: CapCartMarginResult | null; previous: CartMarginSnapshot | null }> => {
  try {
    return await applyCartMarginCap(container, cartId)
  } catch (e) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[margin-protection] carrello ${cartId}: limite non applicato (${e instanceof Error ? e.message : String(e)})`)
    return { result: null, previous: null }
  }
}

export const capCartMarginStepId = "cap-cart-margin"

export const capCartMarginStep = createStep(
  capCartMarginStepId,
  async (input: { cart_id: string }, { container }) => {
    const { result, previous } = await applyCartMarginCapSafely(container, input.cart_id)
    return new StepResponse(result, previous)
  },
  async (previous, { container }) => {
    await restoreCartMarginCap(container, previous)
  }
)
