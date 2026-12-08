import { Modules } from "@medusajs/framework/utils"
import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createProductsWorkflow, createRemoteLinkStep, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import { suggestCategory } from "../../../utils/cj/category-match"
import { matchVariantLinks, resolvePricingRule } from "../../../utils/cj/import-helpers"
import { normalizePricingSettings, resolveVariantPrice } from "../../../utils/cj/pricing"
import { syncCjB2bPricesWorkflow } from "./sync-cj-b2b-prices"
import { estimateCjShippingStep } from "../steps/estimate-cj-shipping"
import type { PricingRule } from "../../../utils/cj/pricing"
import { mapCjProduct } from "../../../utils/cj/product-mapper"
import { createCjInventoryLevelsStep } from "../steps/create-cj-inventory-levels"
import { createCjProductRecordsStep } from "../steps/create-cj-product-records"
import { fetchCjProductStep } from "../steps/fetch-cj-product"
import { getVariantInventoryItemsStep } from "../steps/get-variant-inventory-items"
import { resolveImportContextStep } from "../steps/resolve-import-context"

export type ImportCjProductInput = {
  pid: string
  status?: "draft" | "published"
  pricing?: Partial<PricingRule>
  /** Categorie scelte nell'Admin. Se vuote e auto_category, si sceglie la più simile a quella CJ. */
  category_ids?: string[]
  /** Collezione (es. "Featured" per la home). */
  collection_id?: string | null
  /** Categoria automatica dalla categoria CJ (predefinito: sì). */
  auto_category?: boolean
}

export type ImportCjProductOutput = {
  product_id: string
  created: boolean
  /** Categorie assegnate e se la scelta è stata automatica. */
  categories: { id: string; name: string }[]
  category_auto: boolean
  /** Categoria CJ di origine, utile per capire la scelta automatica. */
  cj_category: string | null
  collection_id: string | null
  /** Prodotto già importato: categorie/collezione aggiornate con le nuove scelte. */
  updated: boolean
}

/**
 * Importa un prodotto CJ come prodotto Medusa (pattern Saga: ogni step che
 * scrive ha la sua compensazione, quindi o va tutto a buon fine o non resta nulla).
 *
 * 1. contesto (profilo di spedizione, canali B2C/B2B, magazzino) e controllo pid già importato
 * 2. se nuovo: lettura da CJ → mappatura (prezzi con la regola CJ_PRICE_*) → prodotto Medusa
 *    → record CJ → link varianti ↔ vid → giacenze iniziali nel magazzino
 * Categoria: quella scelta nell'Admin, altrimenti la più simile alla categoria CJ
 * (utils/cj/category-match.ts); collezione opzionale (es. "Featured" in home).
 * Idempotente: rilanciato sullo stesso pid restituisce il prodotto esistente;
 * se si passano categoria o collezione, le aggiorna sul prodotto esistente.
 */
export const importCjProductWorkflow = createWorkflow("import-cj-product", function (input: ImportCjProductInput) {
  const context = resolveImportContextStep(
    transform(input, (i) => ({ pid: i.pid, category_ids: i.category_ids, collection_id: i.collection_id }))
  )

  const createdProductId = when("import-cj-product-is-new", context, (ctx) => !ctx.existing_product_id).then(() => {
    const cjProduct = fetchCjProductStep(transform(input, (i) => ({ pid: i.pid })))

    // Spedizione CJ stimata verso l'Italia (al meglio: se fallisce il prezzo usa solo il costo).
    const shipping = estimateCjShippingStep(
      transform({ cjProduct, context }, (data) => ({
        groups: [
          {
            from_country_code: data.context.from_country_code,
            variants: data.cjProduct.variants.map((v) => ({ vid: v.vid, weight_g: Number(v.variantWeight) || null })),
          },
        ],
      }))
    )

    // Dove va il prodotto: categorie scelte, altrimenti la più simile a quella CJ.
    const placement = transform({ cjProduct, context, input }, (data) => {
      const explicit = [...new Set(data.input.category_ids ?? [])]
      const nameOf = (id: string) => data.context.categories.find((c) => c.id === id)?.name ?? id
      if (explicit.length) {
        return { categories: explicit.map((id) => ({ id, name: nameOf(id) })), auto: false, cj_category: data.cjProduct.categoryName ?? null }
      }
      const suggestion = data.input.auto_category === false ? null : suggestCategory(data.cjProduct.categoryName, data.context.categories)
      return {
        categories: suggestion ? [{ id: suggestion.id, name: suggestion.name }] : [],
        auto: !!suggestion,
        cj_category: data.cjProduct.categoryName ?? null,
      }
    })

    const mapped = transform({ cjProduct, context, input, placement, shipping }, (data) => {
      // Regole salvate nell'Admin, con eventuali sovrascritture della singola importazione.
      const override = data.input.pricing ?? {}
      const settings = normalizePricingSettings(
        {
          ...data.context.pricing,
          ...(override.multiplier ? { tiers: [{ max_cost_eur: null, multiplier: override.multiplier }] } : {}),
          ...(override.minMarginEur !== undefined ? { min_margin_eur: override.minMarginEur } : {}),
          ...(override.ending !== undefined ? { ending: override.ending } : {}),
        },
        data.context.pricing
      )
      return mapCjProduct(data.cjProduct, {
        pricing: resolvePricingRule(process.env, data.input.pricing),
        shippingByVid: data.shipping.estimates,
        // Gerarchia: regola della categoria scelta (o di un antenato) > regola globale.
        priceFor: (v) =>
          resolveVariantPrice(
            { cost_usd: v.cost_usd, shipping_usd: v.shipping_usd, category_ids: data.placement.categories.map((c) => c.id) },
            { global: settings, categories: data.context.category_nodes, rules: data.context.category_rules }
          ).price,
        shippingProfileId: data.context.shipping_profile_id,
        salesChannelIds: data.context.sales_channel_ids,
        status: data.input.status ?? "draft",
        fromCountryCode: data.context.from_country_code,
        categoryIds: data.placement.categories.map((c) => c.id),
        collectionId: data.input.collection_id ?? null,
      })
    })

    const products = createProductsWorkflow.runAsStep({
      input: transform(mapped, (m) => ({ products: [m.product] })),
    })

    const records = createCjProductRecordsStep(
      transform({ cjProduct, mapped, context }, (data) => ({
        cj_pid: data.cjProduct.pid,
        cj_sku: data.cjProduct.productSku ?? null,
        name: data.mapped.product.title,
        from_country_code: data.context.from_country_code,
        variants: data.mapped.variants,
      }))
    )

    const links = transform({ products, records, mapped }, (data) =>
      matchVariantLinks(
        data.products[0]?.variants ?? [],
        data.records.variants,
        Object.fromEntries(data.mapped.variants.map((v) => [v.cj_vid, v.sku]))
      ).map((pair) => ({
        [Modules.PRODUCT]: { product_variant_id: pair.product_variant_id },
        [CJ_DROPSHIPPING_MODULE]: { cj_variant_id: pair.cj_variant_id },
      }))
    )
    createRemoteLinkStep(links)

    const items = getVariantInventoryItemsStep(
      transform(products, (p) => ({ variant_ids: (p[0]?.variants ?? []).map((v) => v.id) }))
    )

    const levels = transform({ items, products, mapped, context }, (data) => {
      const stockBySku = new Map(data.mapped.variants.map((v) => [v.sku, v.stock]))
      const skuByVariant = new Map((data.products[0]?.variants ?? []).map((v) => [v.id, v.sku ?? ""]))
      return data.items.map((item) => ({
        inventory_item_id: item.inventory_item_id,
        location_id: data.context.stock_location_id,
        stocked_quantity: stockBySku.get(skuByVariant.get(item.variant_id) ?? "") ?? 0,
      }))
    })

    // Niente "when" annidato (non supportato dal workflow SDK): lo step ignora le liste vuote.
    createCjInventoryLevelsStep(transform(levels, (l) => ({ levels: l })))

    // Prezzi aziende (listino B2B) per le nuove varianti.
    syncCjB2bPricesWorkflow.runAsStep({ input: transform(products, (p) => ({ product_ids: [p[0].id] })) })

    return transform({ products, placement }, (data) => ({ id: data.products[0].id, placement: data.placement }))
  })

  // Prodotto già importato con nuove scelte di categoria/collezione: si aggiornano.
  const updatedExisting = when(
    "import-cj-product-update-placement",
    { context, input },
    (data) => !!data.context.existing_product_id && (!!data.input.category_ids?.length || !!data.input.collection_id)
  ).then(() => {
    updateProductsWorkflow.runAsStep({
      input: transform({ context, input }, (data) => ({
        selector: { id: data.context.existing_product_id as string },
        update: {
          ...(data.input.category_ids?.length ? { category_ids: [...new Set(data.input.category_ids)] } : {}),
          ...(data.input.collection_id ? { collection_id: data.input.collection_id } : {}),
        },
      })),
    })
    return transform({ context, input }, (data) => ({
      categories: (data.input.category_ids ?? []).map((id) => ({
        id,
        name: data.context.categories.find((c) => c.id === id)?.name ?? id,
      })),
    }))
  })

  const result = transform({ context, createdProductId, updatedExisting, input }, (data): ImportCjProductOutput => {
    const created = data.createdProductId
    return {
      product_id: (created?.id ?? data.context.existing_product_id) as string,
      created: !!created,
      categories: created?.placement.categories ?? data.updatedExisting?.categories ?? [],
      category_auto: created?.placement.auto ?? false,
      cj_category: created?.placement.cj_category ?? null,
      collection_id: data.input.collection_id ?? null,
      updated: !!data.updatedExisting,
    }
  })

  return new WorkflowResponse(result)
})
