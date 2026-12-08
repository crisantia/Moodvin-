import type { CjInventory, CjStockData } from "../../modules/cj-dropshipping/lib/types"
import { DEFAULT_PRICING_RULE, pricingRuleFromEnv, type PricingRule } from "./pricing"

/**
 * Regole pure per importazione e sincronizzazione CJ (testate in
 * __tests__/cj-import-helpers.unit.spec.ts).
 */

/** Regola prezzi: variabili d'ambiente CJ_PRICE_* con eventuali sovrascritture dalla richiesta. */
export const resolvePricingRule = (
  env: Record<string, string | undefined>,
  override?: Partial<PricingRule> | null
): PricingRule => {
  const base = pricingRuleFromEnv(env)
  const clean = Object.fromEntries(
    Object.entries(override ?? {}).filter(([, v]) => v !== undefined && v !== null && Number.isFinite(Number(v)))
  ) as Partial<PricingRule>
  const merged = { ...base, ...clean }
  if (!(merged.multiplier > 0)) merged.multiplier = DEFAULT_PRICING_RULE.multiplier
  if (!(merged.usdToEur > 0)) merged.usdToEur = DEFAULT_PRICING_RULE.usdToEur
  return merged
}

export type CreatedVariantLike = {
  id: string
  sku?: string | null
  metadata?: Record<string, unknown> | null
}

export type CjVariantRecordLike = { id: string; cj_vid: string }

/**
 * Coppie variante Medusa ↔ variante CJ: per metadata.cj_vid (messo dal mapper)
 * e, in mancanza, per SKU.
 */
export const matchVariantLinks = (
  created: CreatedVariantLike[],
  cjRecords: CjVariantRecordLike[],
  skuByVid: Record<string, string> = {}
): { product_variant_id: string; cj_variant_id: string }[] => {
  const recordByVid = new Map(cjRecords.map((r) => [r.cj_vid, r]))
  const vidBySku = new Map(Object.entries(skuByVid).map(([vid, sku]) => [sku, vid]))
  const used = new Set<string>()

  return created.flatMap((variant) => {
    const metaVid = typeof variant.metadata?.cj_vid === "string" ? variant.metadata.cj_vid : undefined
    const vid = metaVid ?? (variant.sku ? vidBySku.get(variant.sku) : undefined)
    const record = vid ? recordByVid.get(vid) : undefined
    if (!record || used.has(record.id)) return []
    used.add(record.id)
    return [{ product_variant_id: variant.id, cj_variant_id: record.id }]
  })
}

/** Giacenza totale di una variante CJ nel paese indicato (righe di /product/stock/queryByVid). */
export const stockForCountry = (rows: CjStockData[], countryCode: string): number =>
  rows
    .filter((row) => row.countryCode?.toUpperCase() === countryCode.toUpperCase())
    .reduce((sum, row) => sum + Math.max(0, Math.floor(Number(row.totalInventoryNum ?? row.cjInventoryNum ?? 0) || 0)), 0)

/** Dati per il catalogo nell'Admin (forma compatta, indipendente da CJ). */
export const toCatalogItem = (p: {
  id: string
  nameEn: string
  bigImage?: string | null
  sellPrice?: string | number | null
  warehouseInventoryNum?: number | null
}) => ({
  id: p.id,
  name: p.nameEn,
  image: p.bigImage ?? null,
  // CJ può restituire un intervallo ("3.20 -- 5.10"): si mostra il prezzo minimo.
  price_usd: Number(String(p.sellPrice ?? "").split(/\s*-{1,2}\s*/)[0]) || null,
  stock: p.warehouseInventoryNum ?? null,
})

/** Unisce al prodotto CJ le giacenze per variante lette a parte (vid → inventari). */
export const withInventories = <P extends { variants: { vid: string; inventories?: CjInventory[] | null }[] }>(
  product: P,
  inventoriesByVid: Record<string, CjInventory[]>
): P => ({
  ...product,
  variants: product.variants.map((v) => ({
    ...v,
    inventories: inventoriesByVid[v.vid]?.length ? inventoriesByVid[v.vid] : v.inventories ?? [],
  })),
})
