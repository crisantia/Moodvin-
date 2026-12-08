import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Button, Container, Heading, StatusBadge, Text, toast } from "@medusajs/ui"
import { useCjOrders, useRetryCjOrder } from "../hooks/api/cj-orders"
import { CJ_ORDER_STATUS, cjTrackingUrl } from "../lib/cj-order-status"

/** Pagina ordine: stato della parte CJdropshipping (solo se l'ordine ne ha una). */
const CjOrderStatusWidget = ({ data: order }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const { data } = useCjOrders({ order_number: order.id, limit: 1 })
  const retry = useRetryCjOrder()
  const cj = data?.cj_orders[0]
  if (!cj) return null

  const s = CJ_ORDER_STATUS[cj.status]
  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex items-center justify-between">
        <Heading level="h2">CJdropshipping{cj.sandbox ? " (prova)" : ""}</Heading>
        <StatusBadge color={s.color}>{s.label}</StatusBadge>
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <Text size="small" className="text-ui-fg-subtle">Ordine CJ</Text>
        <Text size="small" className="font-mono">{cj.cj_order_id ?? "—"}</Text>
        <Text size="small" className="text-ui-fg-subtle">Corriere</Text>
        <Text size="small">{cj.logistic_name ?? "—"}</Text>
        <Text size="small" className="text-ui-fg-subtle">Tracking</Text>
        <Text size="small">
          {cj.tracking_number ? (
            <a href={cjTrackingUrl(cj.tracking_number)} target="_blank" rel="noreferrer" className="text-ui-fg-interactive">
              {cj.tracking_number}
            </a>
          ) : (
            "—"
          )}
        </Text>
      </div>
      {cj.last_error && (
        <Text size="small" className="text-ui-fg-error">
          {cj.last_error}
        </Text>
      )}
      {cj.status === "failed" && (
        <Button
          size="small"
          variant="secondary"
          isLoading={retry.isPending}
          onClick={() =>
            retry.mutate(cj.id, {
              onSuccess: () => toast.success("Ordine reinviato a CJ"),
              onError: (e) => toast.error("Nuovo tentativo non riuscito", { description: e.message }),
            })
          }
        >
          Riprova l'invio a CJ
        </Button>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.after",
})

export default CjOrderStatusWidget
