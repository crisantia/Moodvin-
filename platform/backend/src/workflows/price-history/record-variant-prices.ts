import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { IPricingModuleService } from "@medusajs/framework/types"
import { PRICE_HISTORY_MODULE, type PriceHistoryModuleService } from "../../modules/price-history"
import { type CurrentPrice, historyKey, pricesToRecord } from "../../utils/price-history"

export type RecordVariantPricesInput = { variant_ids: string[] }

/**
 * Prezzo effettivo attuale (listini sconto compresi, senza regole cliente) per
 * ogni variante e valuta del negozio. Sola lettura.
 */
const loadCurrentPricesStep = createStep(
  "load-current-variant-prices",
  async (input: RecordVariantPricesInput, { container }) => {
    const ids = [...new Set(input.variant_ids)].filter(Boolean)
    if (!ids.length) return new StepResponse([] as CurrentPrice[])

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const pricing = container.resolve<IPricingModuleService>(Modules.PRICING)

    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["id", "price_set.id"],
      filters: { id: ids },
    })
    const variantBySet = new Map<string, string>()
    for (const v of variants) {
      const setId = (v as { price_set?: { id?: string } | null }).price_set?.id
      if (setId) variantBySet.set(setId, v.id)
    }
    if (!variantBySet.size) return new StepResponse([] as CurrentPrice[])

    const { data: stores } = await query.graph({ entity: "store", fields: ["supported_currencies.currency_code"] })
    const currencies = [
      ...new Set(
        stores.flatMap((s) => (s.supported_currencies ?? []).map((c) => (c?.currency_code ?? "").toLowerCase())).filter(Boolean)
      ),
    ]

    const current: CurrentPrice[] = []
    for (const currency_code of currencies) {
      const calculated = await pricing.calculatePrices({ id: [...variantBySet.keys()] }, { context: { currency_code } })
      for (const price of calculated) {
        const variantId = variantBySet.get(price.id)
        const amount = Number(price.calculated_amount)
        if (!variantId || !Number.isFinite(amount)) continue
        current.push({
          variant_id: variantId,
          currency_code,
          amount,
          price_list_id: price.calculated_price?.price_list_id ?? null,
        })
      }
    }
    return new StepResponse(current)
  }
)

/** Salva solo i prezzi cambiati dall'ultima registrazione. Compensazione: cancella le righe create. */
const recordChangedPricesStep = createStep(
  "record-changed-variant-prices",
  async (current: CurrentPrice[], { container }) => {
    if (!current.length) return new StepResponse({ recorded: 0 }, [] as string[])
    const history = container.resolve<PriceHistoryModuleService>(PRICE_HISTORY_MODULE)

    const variantIds = [...new Set(current.map((c) => c.variant_id))]
    const existing = await history.listPriceHistories(
      { variant_id: variantIds },
      { order: { recorded_at: "DESC" }, take: null }
    )
    const lastByKey = new Map<string, { amount: number; price_list_id: string | null }>()
    for (const row of existing) {
      const key = historyKey(row.variant_id, row.currency_code)
      if (!lastByKey.has(key)) lastByKey.set(key, { amount: Number(row.amount), price_list_id: row.price_list_id ?? null })
    }

    const changed = pricesToRecord(current, lastByKey)
    if (!changed.length) return new StepResponse({ recorded: 0 }, [] as string[])

    const now = new Date()
    const created = await history.createPriceHistories(
      changed.map((c) => ({
        variant_id: c.variant_id,
        currency_code: c.currency_code.toLowerCase(),
        amount: c.amount,
        price_list_id: c.price_list_id,
        recorded_at: now,
      }))
    )
    return new StepResponse({ recorded: created.length }, created.map((r) => r.id))
  },
  async (createdIds: string[] | undefined, { container }) => {
    if (!createdIds?.length) return
    await container.resolve<PriceHistoryModuleService>(PRICE_HISTORY_MODULE).deletePriceHistories(createdIds)
  }
)

/** Registra nello storico i prezzi effettivi delle varianti indicate (se cambiati). Idempotente. */
export const recordVariantPricesWorkflow = createWorkflow(
  "record-variant-prices",
  function (input: RecordVariantPricesInput) {
    const current = loadCurrentPricesStep(input)
    const result = recordChangedPricesStep(current)
    return new WorkflowResponse(result)
  }
)
