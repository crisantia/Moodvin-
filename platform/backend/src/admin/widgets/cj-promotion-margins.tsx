import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { useCjPromotionMarginCheck, type CjPromotionRisk } from "../hooks/api/cj-margin"
import { formatEur } from "../lib/cj-pricing"

const SCENARIO: Record<CjPromotionRisk["scenario"], string> = {
  percentage: "sconto percentuale",
  fixed_single_unit: "importo fisso su 1 pezzo",
  buyget_same_line: "prendi X paghi Y sullo stesso articolo",
  buyget_free_item: "articolo in omaggio",
}

/**
 * Pagina promozione: stima del prezzo per pezzo nel caso peggiore sui prodotti
 * CJ coinvolti (sconto della promozione sopra l'eventuale prezzo saldi attivo)
 * e confronto con il prezzo pavimento. Le altre promozioni cumulabili non sono
 * incluse nella stima.
 */
const CjPromotionMarginsWidget = ({ data: promotion }: DetailWidgetProps<HttpTypes.AdminPromotion>) => {
  const { data, isLoading } = useCjPromotionMarginCheck(promotion.id)
  if (isLoading || !data || data.checked === 0) return null
  const risks = data.risks

  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading level="h2">Margini CJ</Heading>
        {risks.length ? (
          <Badge size="2xsmall" color={data.margin_protection ? "orange" : "red"}>
            {risks.length} di {data.checked} sotto il minimo
          </Badge>
        ) : (
          <Badge size="2xsmall" color="green">
            {data.checked} varianti CJ ok
          </Badge>
        )}
      </div>
      {risks.length > 0 && (
        <>
          <Text size="small" className="text-ui-fg-subtle">
            {data.margin_protection
              ? "Protezione del margine attiva: nel carrello lo sconto su questi articoli viene limitato al prezzo minimo."
              : "Protezione del margine disattivata: con questa promozione questi articoli si vendono sotto il minimo."}{" "}
            Stima nel caso peggiore, compreso l'eventuale prezzo saldi attivo; altre promozioni cumulabili possono scontare
            ancora.
          </Text>
          <div className="flex flex-col divide-y divide-ui-border-base">
            {risks.map((r) => (
              <div key={r.variant_id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
                <div className="flex min-w-0 flex-col">
                  {r.product_id ? (
                    <Link to={`/products/${r.product_id}`} className="txt-compact-small-plus truncate text-ui-fg-interactive">
                      {r.product_title}
                    </Link>
                  ) : (
                    <Text size="small" weight="plus" className="truncate">
                      {r.product_title}
                    </Text>
                  )}
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {[r.variant_title, r.sku].filter(Boolean).join(" · ")}
                  </Text>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Prezzo {formatEur(r.effective_price)}
                    {r.sale_price !== null && r.sale_price_list ? ` (saldi: ${r.sale_price_list})` : ""} · {SCENARIO[r.scenario]}
                  </Text>
                  {r.below_floor_without_promotion && (
                    <Text size="xsmall" className="text-ui-fg-error">
                      Già sotto il minimo senza la promozione
                    </Text>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end">
                  <Text size="small" className="text-ui-fg-error">
                    {formatEur(r.worst_unit_price)}
                  </Text>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    minimo {formatEur(r.floor_price)}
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
  zone: "promotion.details.after",
})

export default CjPromotionMarginsWidget
