import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { useCjPriceListMarginCheck } from "../hooks/api/cj-margin"
import { formatEur } from "../lib/cj-pricing"

/**
 * Pagina listino (es. saldi Black Friday): varianti CJ con il prezzo del
 * listino sotto il prezzo pavimento (costo totale + margine minimo, IVA e
 * commissioni comprese). Il carrello non alza i prezzi dei listini: si
 * correggono qui.
 */
const CjPriceListMarginsWidget = ({ data: priceList }: DetailWidgetProps<HttpTypes.AdminPriceList>) => {
  const { data, isLoading } = useCjPriceListMarginCheck(priceList.id)
  if (isLoading || !data || data.checked === 0) return null
  const breaches = data.breaches

  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading level="h2">Margini CJ</Heading>
        {breaches.length ? (
          <Badge size="2xsmall" color="red">
            {breaches.length} sotto il minimo
          </Badge>
        ) : (
          <Badge size="2xsmall" color="green">
            {data.checked} varianti CJ ok
          </Badge>
        )}
      </div>
      {breaches.length > 0 && (
        <>
          <Text size="small" className="text-ui-fg-subtle">
            Questi prezzi del listino scendono sotto il prezzo minimo (costo CJ con spedizione + margine minimo, al netto di IVA
            e commissioni). Il carrello non li modifica: correggi il prezzo nel listino. Con la protezione del margine attiva,
            su queste righe le promozioni non applicano altri sconti.
          </Text>
          <div className="flex flex-col divide-y divide-ui-border-base">
            {breaches.map((b) => (
              <div key={`${b.variant_id}-${b.min_quantity ?? 1}`} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
                <div className="flex min-w-0 flex-col">
                  {b.product_id ? (
                    <Link to={`/products/${b.product_id}`} className="txt-compact-small-plus truncate text-ui-fg-interactive">
                      {b.product_title}
                    </Link>
                  ) : (
                    <Text size="small" weight="plus" className="truncate">
                      {b.product_title}
                    </Text>
                  )}
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {[b.variant_title, b.sku].filter(Boolean).join(" · ")}
                    {b.min_quantity && b.min_quantity > 1 ? ` · da ${b.min_quantity} pz` : ""}
                  </Text>
                </div>
                <div className="flex shrink-0 flex-col items-end">
                  <Text size="small" className="text-ui-fg-error">
                    {formatEur(b.list_price)}
                  </Text>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    minimo {formatEur(b.floor_price)}
                  </Text>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "price_list.details.after",
})

export default CjPriceListMarginsWidget
