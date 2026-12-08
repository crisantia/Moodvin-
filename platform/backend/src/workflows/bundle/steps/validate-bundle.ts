import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { validateBundle, type BundleInput } from "../../../utils/bundle/rules"

/**
 * Controlla un bundle prima di salvarlo: regole pure (utils/bundle/rules.ts) e
 * esistenza di prodotti e varianti (la variante deve appartenere al prodotto).
 */
export const validateBundleStep = createStep("validate-bundle", async (input: BundleInput, { container }) => {
  const errors = validateBundle(input)
  if (!errors.length) {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const productIds = [...new Set(input.items.map((i) => i.product_id))]
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "variants.id"],
      filters: { id: productIds },
    })
    const products = new Map(
      (data as { id: string; variants?: ({ id: string } | null)[] | null }[]).map((p) => [
        p.id,
        new Set((p.variants ?? []).filter((v): v is { id: string } => !!v).map((v) => v.id)),
      ])
    )
    for (const item of input.items) {
      const variants = products.get(item.product_id)
      if (!variants) errors.push(`Prodotto ${item.product_id} non trovato.`)
      else if (item.variant_id && !variants.has(item.variant_id)) {
        errors.push(`La variante ${item.variant_id} non appartiene al prodotto ${item.product_id}.`)
      }
    }
  }
  if (errors.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, errors.join(" "))
  return new StepResponse(true)
})
