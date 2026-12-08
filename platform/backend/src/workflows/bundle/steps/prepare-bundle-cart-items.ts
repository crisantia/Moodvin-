import { ContainerRegistrationKeys, generateEntityId, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { BUNDLE_MODULE } from "../../../modules/bundle"
import type BundleModuleService from "../../../modules/bundle/service"
import { STORE_SETTINGS_MODULE } from "../../../modules/store-settings"
import type StoreSettingsModuleService from "../../../modules/store-settings/service"
import { BUNDLE_GROUP_KEY, BUNDLE_ID_KEY, BUNDLE_ITEM_KEY } from "../../../utils/bundle/cart"
import { bundleAppliesToCurrency, isBundleLive } from "../../../utils/bundle/rules"

export type PrepareBundleCartItemsInput = {
  cart_id: string
  bundle_id: string
  /** Numero di set (default 1). */
  quantity?: number
  /** Variante scelta per gli articoli del bundle senza variante fissa: { bundle_item_id: variant_id }. */
  variants?: Record<string, string>
}

export type BundleCartLine = {
  variant_id: string
  quantity: number
  metadata: Record<string, string>
}

/**
 * Controlla che il bundle sia attivo (e l'interruttore generale acceso) e
 * prepara le righe con i metadata del gruppo. Solo letture: nessuna compensazione.
 */
export const prepareBundleCartItemsStep = createStep(
  "prepare-bundle-cart-items",
  async (input: PrepareBundleCartItemsInput, { container }) => {
    const flags = await container.resolve<StoreSettingsModuleService>(STORE_SETTINGS_MODULE).getFlags()
    if (!flags.bundles_enabled) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "I bundle non sono attivi.")

    const service = container.resolve<BundleModuleService>(BUNDLE_MODULE)
    const [bundle] = await service.listBundles({ id: input.bundle_id }, { relations: ["items"] })
    if (!bundle || !isBundleLive(bundle)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Bundle non disponibile.")

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: carts } = await query.graph({ entity: "cart", fields: ["id", "currency_code", "completed_at"], filters: { id: input.cart_id } })
    const cart = carts[0] as { id: string; currency_code: string; completed_at?: Date | null } | undefined
    if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Carrello non trovato.")
    if (!bundleAppliesToCurrency(bundle, cart.currency_code)) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Bundle non disponibile in questa valuta.")
    }

    const items = bundle.items ?? []
    const productIds = [...new Set(items.map((i) => i.product_id))]
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "status", "variants.id"],
      filters: { id: productIds },
    })
    const variantsByProduct = new Map(
      (products as { id: string; status: string; variants?: ({ id: string } | null)[] | null }[])
        .filter((p) => p.status === "published")
        .map((p) => [p.id, (p.variants ?? []).filter((v): v is { id: string } => !!v).map((v) => v.id)])
    )

    const sets = Math.max(1, Math.floor(input.quantity ?? 1))
    const groupId = generateEntityId(undefined, "bgrp")
    const lines: BundleCartLine[] = items.map((item) => {
      const variants = variantsByProduct.get(item.product_id)
      if (!variants) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Un prodotto del bundle non è più in vendita.")
      const chosen = item.variant_id ?? input.variants?.[item.id] ?? (variants.length === 1 ? variants[0] : null)
      if (!chosen || !variants.includes(chosen)) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `Scegli una variante valida per l'articolo ${item.id}.`)
      }
      return {
        variant_id: chosen,
        quantity: Math.max(1, item.quantity) * sets,
        metadata: { [BUNDLE_ID_KEY]: bundle.id, [BUNDLE_GROUP_KEY]: groupId, [BUNDLE_ITEM_KEY]: item.id },
      }
    })
    return new StepResponse({ bundle_group_id: groupId, items: lines })
  }
)
