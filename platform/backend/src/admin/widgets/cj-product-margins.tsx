import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { useCjPricingVariants } from "../hooks/api/cj-pricing"
import { formatEur, formatPercent, formatUsd } from "../lib/cj-pricing"

/** Pagina prodotto: costo CJ, prezzo e margine per variante (solo prodotti CJ). */
const CjProductMarginsWidget = ({ data: product }: DetailWidgetProps<HttpTypes.AdminProduct>) => {
  const { data } = useCjPricingVariants({ product_id: product.id, limit: 100 })
  const rows = data?.variants ?? []
  if (!rows.length) return null

  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex items-center justify-between">
        <Heading level="h2">Margini CJ</Heading>
        <Link to="/cj/prezzi" className="txt-compact-small text-ui-fg-interactive">
          Prezzi e margini
        </Link>
      </div>
      <div className="flex flex-col divide-y divide-ui-border-base">
        {rows.map((r) => (
          <div key={r.cj_variant_id} className="flex items-start justify-between gap-x-3 py-2">
            <div className="flex min-w-0 flex-col">
              <Text size="small" weight="plus" className="truncate">
                {r.variant_title ?? r.sku ?? r.cj_vid}
              </Text>
              <Text size="xsmall" className="text-ui-fg-subtle">
                Costo {formatUsd(r.cost_usd)} + sped. {r.shipping_usd === null ? "?" : formatUsd(r.shipping_usd)} ={" "}
                {formatEur(r.landed_cost_eur)}
              </Text>
            </div>
            <div className="flex shrink-0 flex-col items-end">
              <Text size="small">{formatEur(r.price_eur)}</Text>
              {r.margin && (
                <Text size="xsmall" className={r.margin.below_cost ? "text-ui-fg-error" : "text-ui-fg-subtle"}>
                  {formatEur(r.margin.margin_eur)} ({formatPercent(r.margin.margin_percent)})
                </Text>
              )}
              {r.margin?.below_cost ? (
                <Badge size="2xsmall" color="red">Sotto costo</Badge>
              ) : r.margin?.below_min_margin ? (
                <Badge size="2xsmall" color="orange">Margine basso</Badge>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.side.after",
})

export default CjProductMarginsWidget
