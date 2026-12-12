import { ContainerRegistrationKeys, Modules, PriceListStatus, PriceListType } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  B2B_CUSTOMER_GROUP_NAME,
  B2B_PRICE_LIST_METADATA_KEY,
  B2B_PRICE_LIST_TITLE,
  findB2bPriceListId,
} from "../helpers/pricing-data"
import type { CjB2bTarget } from "./compute-cj-b2b-prices"

const GROUP_RULE = "customer.groups.id"

type Compensation = {
  created_group_id: string | null
  created_list_id: string | null
  list_id: string | null
  previous_rules: string[] | null
  added_price_ids: string[]
  updated: { id: string; price_set_id: string; amount: number }[]
  removed: { price_set_id: string; amount: number }[]
}

/**
 * Scrive i prezzi B2B nel listino "Zampilo B2B · prodotti CJ" (tipo override,
 * valido per i clienti del gruppo "Zampilo B2B" e dei gruppi delle aziende; il
 * canale B2B non è una regola possibile nel contesto prezzi di Medusa, i gruppi
 * clienti sì). Crea gruppo e listino se mancano, aggiorna le regole del listino,
 * aggiunge/aggiorna/rimuove solo i prezzi che cambiano (idempotente).
 * Compensazione: annulla ogni modifica fatta.
 */
export const upsertCjB2bPricesStep = createStep(
  "upsert-cj-b2b-prices",
  async (input: { targets: CjB2bTarget[] }, { container }) => {
    const pricing = container.resolve(Modules.PRICING)
    const customers = container.resolve(Modules.CUSTOMER)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const comp: Compensation = {
      created_group_id: null,
      created_list_id: null,
      list_id: null,
      previous_rules: null,
      added_price_ids: [],
      updated: [],
      removed: [],
    }
    const wanted = input.targets.filter((t) => t.amount !== null)
    let listId = await findB2bPriceListId(container)
    if (!listId && !wanted.length) return new StepResponse({ changed_variant_ids: [] as string[], price_list_id: null as string | null }, comp)

    // Gruppi: quello dedicato (creato se manca) + quelli collegati alle aziende.
    let [group] = await customers.listCustomerGroups({ name: B2B_CUSTOMER_GROUP_NAME }, { take: 1 })
    if (!group) {
      group = await customers.createCustomerGroups({ name: B2B_CUSTOMER_GROUP_NAME })
      comp.created_group_id = group.id
    }
    const { data: companies } = await query.graph({ entity: "company", fields: ["customer_group.id"] })
    const groupIds = [
      ...new Set([group.id, ...companies.map((c) => (c as { customer_group?: { id: string } | null }).customer_group?.id).filter((id): id is string => !!id)]),
    ].sort()

    if (!listId) {
      const [list] = await pricing.createPriceLists([
        {
          title: B2B_PRICE_LIST_TITLE,
          description: "Prezzi aziende dei prodotti CJ (gestito da Prezzi e margini: non modificare a mano).",
          type: PriceListType.OVERRIDE,
          status: PriceListStatus.ACTIVE,
          rules: { [GROUP_RULE]: groupIds },
          metadata: { [B2B_PRICE_LIST_METADATA_KEY]: true },
        },
      ])
      listId = list.id
      comp.created_list_id = list.id
    } else {
      const [list] = await pricing.listPriceLists({ id: [listId] }, { relations: ["price_list_rules"] })
      const current = ((list as { price_list_rules?: { attribute: string; value: string | string[] }[] }).price_list_rules ?? [])
        .filter((r) => r.attribute === GROUP_RULE)
        .flatMap((r) => (Array.isArray(r.value) ? r.value : [r.value]))
        .sort()
      if (current.join() !== groupIds.join()) {
        await pricing.setPriceListRules({ price_list_id: listId, rules: { [GROUP_RULE]: groupIds } })
        comp.previous_rules = current
      }
    }
    comp.list_id = listId

    const existing = await pricing.listPrices({ price_list_id: [listId], price_set_id: input.targets.map((t) => t.price_set_id) })
    const bySet = new Map(existing.filter((p) => p.currency_code === "eur").map((p) => [p.price_set_id as string, p]))
    const changed: string[] = []
    const toAdd: { amount: number; currency_code: string; price_set_id: string }[] = []
    const toUpdate: { id: string; amount: number; currency_code: string; price_set_id: string }[] = []
    const toRemove: string[] = []

    for (const t of input.targets) {
      const current = bySet.get(t.price_set_id)
      const amount = current ? Number(current.amount) : null
      if (t.amount === null) {
        if (current) {
          toRemove.push(current.id)
          comp.removed.push({ price_set_id: t.price_set_id, amount: amount! })
          changed.push(t.variant_id)
        }
      } else if (!current) {
        toAdd.push({ amount: t.amount, currency_code: "eur", price_set_id: t.price_set_id })
        changed.push(t.variant_id)
      } else if (amount !== t.amount) {
        toUpdate.push({ id: current.id, amount: t.amount, currency_code: "eur", price_set_id: t.price_set_id })
        comp.updated.push({ id: current.id, price_set_id: t.price_set_id, amount: amount! })
        changed.push(t.variant_id)
      }
    }

    if (toAdd.length) {
      const added = await pricing.addPriceListPrices([{ price_list_id: listId, prices: toAdd }])
      comp.added_price_ids = added.map((p) => p.id)
    }
    if (toUpdate.length) await pricing.updatePriceListPrices([{ price_list_id: listId, prices: toUpdate }])
    if (toRemove.length) await pricing.removePrices(toRemove)

    return new StepResponse({ changed_variant_ids: changed, price_list_id: listId as string | null }, comp)
  },
  async (comp, { container }) => {
    if (!comp) return
    const pricing = container.resolve(Modules.PRICING)
    const customers = container.resolve(Modules.CUSTOMER)
    if (comp.created_list_id) {
      await pricing.deletePriceLists([comp.created_list_id])
    } else if (comp.list_id) {
      if (comp.added_price_ids.length) await pricing.removePrices(comp.added_price_ids)
      if (comp.updated.length) {
        await pricing.updatePriceListPrices([
          { price_list_id: comp.list_id, prices: comp.updated.map((u) => ({ ...u, currency_code: "eur" })) },
        ])
      }
      if (comp.removed.length) {
        await pricing.addPriceListPrices([
          { price_list_id: comp.list_id, prices: comp.removed.map((r) => ({ ...r, currency_code: "eur" })) },
        ])
      }
      if (comp.previous_rules) {
        await pricing.setPriceListRules({ price_list_id: comp.list_id, rules: { [GROUP_RULE]: comp.previous_rules } })
      }
    }
    if (comp.created_group_id) await customers.deleteCustomerGroups([comp.created_group_id])
  }
)
