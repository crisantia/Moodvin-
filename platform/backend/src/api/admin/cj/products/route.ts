import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { AdminCjProductsParamsType } from "./validators"

/** GET /admin/cj/products — prodotti CJ importati, con il prodotto Medusa collegato. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { limit, offset } = req.validatedQuery as AdminCjProductsParamsType

  const { data, metadata } = await query.graph({
    entity: "cj_product",
    fields: [
      "id",
      "cj_pid",
      "name",
      "from_country_code",
      "last_synced_at",
      "created_at",
      "variants.id",
      "variants.last_known_stock",
      "variants.product_variant.product_id",
    ],
    pagination: { take: limit, skip: offset, order: { created_at: "DESC" } },
  })

  res.json({
    products: data.map((p) => {
      const variants = (p.variants ?? []).filter(Boolean) as {
        last_known_stock?: number
        product_variant?: { product_id?: string } | null
      }[]
      return {
        id: p.id,
        cj_pid: p.cj_pid,
        name: p.name,
        from_country_code: p.from_country_code,
        last_synced_at: p.last_synced_at,
        created_at: p.created_at,
        variants_count: variants.length,
        stock: variants.reduce((sum, v) => sum + (v.last_known_stock ?? 0), 0),
        product_id: variants.map((v) => v.product_variant?.product_id).find(Boolean) ?? null,
      }
    }),
    count: metadata?.count ?? data.length,
    limit,
    offset,
  })
}
