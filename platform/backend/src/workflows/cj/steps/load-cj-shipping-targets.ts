import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE } from "../../../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../../../modules/cj-dropshipping/service"
import { isShippingStale } from "../../../utils/cj/shipping-estimate"

export type LoadCjShippingTargetsInput = {
  /** Varianti CJ (id del modulo o del prodotto Medusa); se assenti, tutte quelle da aggiornare. */
  variant_ids?: string[]
  /** Massimo di prodotti per esecuzione (ogni prodotto costa fino a 5 chiamate CJ). */
  limit: number
  /** true: ricalcola anche le stime recenti (meno di 7 giorni). */
  force?: boolean
}

/**
 * Sceglie i prodotti CJ di cui ricalcolare la spedizione (sola lettura). Si
 * ricalcola l'intero prodotto se almeno una variante ha la stima mancante o
 * vecchia: le varianti dello stesso prodotto condividono le chiamate a CJ.
 */
export const loadCjShippingTargetsStep = createStep(
  "load-cj-shipping-targets",
  async (input: LoadCjShippingTargetsInput, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const now = new Date()
    const ids = input.variant_ids?.length ? new Set(input.variant_ids) : null

    const products = await cj.listCjProducts({}, { relations: ["variants"], take: 5000, order: { created_at: "ASC" } })
    const groups = products
      .filter((p) =>
        (p.variants ?? []).some(
          (v) =>
            (!ids || ids.has(v.id)) && (input.force || ids || isShippingStale(v.shipping_checked_at as Date | null, now))
        )
      )
      .slice(0, input.limit)
      .map((p) => ({
        from_country_code: p.from_country_code,
        variants: (p.variants ?? []).map((v) => ({ vid: v.cj_vid, weight_g: v.weight_g, id: v.id })),
      }))

    return new StepResponse({ groups })
  }
)
