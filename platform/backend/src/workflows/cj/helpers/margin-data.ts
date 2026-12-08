import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import { STORE_SETTINGS_MODULE } from "../../../modules/store-settings"
import type StoreSettingsModuleService from "../../../modules/store-settings/service"
import { DEFAULT_STORE_FLAGS } from "../../../utils/store-settings"
import { floorUnitGrossEur } from "../../../utils/cj/margin-floor"
import {
  resolveCategoryRule,
  type CategoryNode,
  type CategoryPricingRule,
  type CategoryRuleOverride,
  type PricingSettings,
} from "../../../utils/cj/pricing"

/**
 * Dati per la protezione del margine: costo CJ e regole di prezzo effettive
 * (globale o di categoria) per le varianti del negozio collegate a CJ.
 * Caricamento leggero, pensato per girare a ogni aggiornamento del carrello:
 * le categorie si leggono solo se esistono regole di categoria attive.
 */

export type VariantFloorInput = {
  variant_id: string
  product_id: string
  cost_usd: number
  shipping_usd: number | null
  settings: PricingSettings
}

/** Pavimento lordo per pezzo con l'aliquota indicata (frazione). */
export const floorFor = (v: VariantFloorInput, taxRate?: number): number | null =>
  floorUnitGrossEur(v.cost_usd, v.shipping_usd, v.settings, taxRate ?? v.settings.vat_rate)

/** Interruttore margin_protection; se il modulo non è disponibile vale il predefinito (attivo). */
export const isMarginProtectionOn = async (container: MedusaContainer): Promise<boolean> => {
  try {
    const settings = container.resolve<StoreSettingsModuleService>(STORE_SETTINGS_MODULE)
    return (await settings.getFlags()).margin_protection
  } catch {
    return DEFAULT_STORE_FLAGS.margin_protection
  }
}

type GraphVariant = {
  id: string
  product_id?: string | null
  product?: { id: string; categories?: ({ id: string } | null)[] | null } | null
  cj_variant?: { cost_usd: number | string | null; shipping_usd: number | string | null } | null
}

const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v))

/** Dati di costo per le varianti indicate; quelle non CJ non compaiono nella mappa. */
export const loadVariantFloorInputs = async (
  container: MedusaContainer,
  variantIds: string[]
): Promise<Map<string, VariantFloorInput>> => {
  const ids = [...new Set(variantIds.filter(Boolean))]
  const out = new Map<string, VariantFloorInput>()
  if (!ids.length) return out

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product_id", "product.id", "product.categories.id", "cj_variant.cost_usd", "cj_variant.shipping_usd"],
    filters: { id: ids },
  })
  const variants = (data as unknown as GraphVariant[]).filter((v) => v.cj_variant && num(v.cj_variant.cost_usd) !== null)
  if (!variants.length) return out

  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  const [global, rawRules] = await Promise.all([cj.getPricingSettings(), cj.listCjCategoryPricingRules({ active: true }, { take: 1000 })])
  const rules: CategoryPricingRule[] = rawRules.map((r) => ({
    category_id: r.category_id,
    active: r.active,
    settings: (r.settings ?? {}) as CategoryRuleOverride,
  }))
  let categories: CategoryNode[] = []
  if (rules.length) {
    const { data: cats } = await query.graph({
      entity: "product_category",
      fields: ["id", "parent_category_id"],
      pagination: { take: 5000, skip: 0 },
    })
    categories = (cats as { id: string; parent_category_id?: string | null }[]).map((c) => ({
      id: c.id,
      parent_category_id: c.parent_category_id ?? null,
    }))
  }

  for (const v of variants) {
    const categoryIds = (v.product?.categories ?? []).filter((c): c is { id: string } => !!c).map((c) => c.id)
    const settings = rules.length ? resolveCategoryRule(categoryIds, categories, rules, global)?.settings ?? global : global
    out.set(v.id, {
      variant_id: v.id,
      product_id: v.product?.id ?? v.product_id ?? "",
      cost_usd: num(v.cj_variant!.cost_usd) ?? 0,
      shipping_usd: num(v.cj_variant!.shipping_usd),
      settings,
    })
  }
  return out
}
