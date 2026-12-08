import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowPath } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Select, StatusBadge, Table, Text, toast, Toaster } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import { type CjOrderStatus, useCjOrders, useRetryCjOrder, useSyncCjOrders } from "../../../hooks/api/cj-orders"
import { CJ_ORDER_STATUS, cjTrackingUrl } from "../../../lib/cj-order-status"

const PAGE_SIZE = 20

/** Ordini inviati a CJdropshipping: stato, tracking, errori e nuovi tentativi. */
const CjOrdersPage = () => {
  const [status, setStatus] = useState<CjOrderStatus | "all">("all")
  const [page, setPage] = useState(0)
  const { data, isLoading, isError, error } = useCjOrders({
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
    ...(status === "all" ? {} : { status }),
  })
  const retry = useRetryCjOrder()
  const sync = useSyncCjOrders()

  const onSync = () =>
    sync.mutate(undefined, {
      onSuccess: ({ summary }) =>
        toast.success("Sincronizzazione completata", {
          description: `${summary.synced} aggiornati, ${summary.retried} reinviati, ${summary.syncErrors + summary.retryErrors} errori`,
        }),
      onError: (e) => toast.error("Sincronizzazione non riuscita", { description: e.message }),
    })

  const onRetry = (id: string) =>
    retry.mutate(id, {
      onSuccess: () => toast.success("Ordine reinviato a CJ"),
      onError: (e) => toast.error("Nuovo tentativo non riuscito", { description: e.message }),
    })

  const count = data?.count ?? 0
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE))

  return (
    <>
      <Container className="flex flex-col gap-y-4 p-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-6">
          <div>
            <Heading>Ordini CJ</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Ordini inviati a CJdropshipping. Stato e tracking si aggiornano da soli ogni 2 ore e con i webhook.
            </Text>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v as CjOrderStatus | "all")
                setPage(0)
              }}
            >
              <Select.Trigger className="w-48">
                <Select.Value placeholder="Stato" />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="all">Tutti gli stati</Select.Item>
                {Object.entries(CJ_ORDER_STATUS).map(([value, { label }]) => (
                  <Select.Item key={value} value={value}>
                    {label}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
            <Button variant="secondary" size="small" onClick={onSync} isLoading={sync.isPending}>
              <ArrowPath />
              Sincronizza ora
            </Button>
          </div>
        </div>

        {isError ? (
          <Text className="px-6 pb-6 text-ui-fg-error">Impossibile caricare gli ordini CJ: {error?.message}</Text>
        ) : isLoading ? (
          <Text className="px-6 text-ui-fg-subtle">Caricamento…</Text>
        ) : !data?.cj_orders.length ? (
          <Text className="px-6 text-ui-fg-subtle">Nessun ordine inviato a CJ.</Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Ordine</Table.HeaderCell>
                <Table.HeaderCell>Ordine CJ</Table.HeaderCell>
                <Table.HeaderCell>Stato</Table.HeaderCell>
                <Table.HeaderCell>Tracking</Table.HeaderCell>
                <Table.HeaderCell>Tentativi</Table.HeaderCell>
                <Table.HeaderCell>Ultimo errore</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data?.cj_orders.map((o) => {
                const s = CJ_ORDER_STATUS[o.status]
                return (
                  <Table.Row key={o.id}>
                    <Table.Cell>
                      {o.order ? <Link to={`/orders/${o.order.id}`}>#{o.order.display_id}</Link> : o.order_number}
                      {o.sandbox && (
                        <Badge size="2xsmall" className="ml-2">
                          prova
                        </Badge>
                      )}
                    </Table.Cell>
                    <Table.Cell className="font-mono text-xs">{o.cj_order_id ?? "—"}</Table.Cell>
                    <Table.Cell>
                      <StatusBadge color={s.color}>{s.label}</StatusBadge>
                    </Table.Cell>
                    <Table.Cell>
                      {o.tracking_number ? (
                        <a href={cjTrackingUrl(o.tracking_number)} target="_blank" rel="noreferrer" className="text-ui-fg-interactive">
                          {o.tracking_number}
                        </a>
                      ) : (
                        "—"
                      )}
                    </Table.Cell>
                    <Table.Cell>{o.attempts}</Table.Cell>
                    <Table.Cell className="max-w-xs truncate" title={o.last_error ?? undefined}>
                      {o.last_error ?? "—"}
                    </Table.Cell>
                    <Table.Cell>
                      {o.status === "failed" && (
                        <Button size="small" variant="secondary" onClick={() => onRetry(o.id)} isLoading={retry.isPending && retry.variables === o.id}>
                          Riprova
                        </Button>
                      )}
                    </Table.Cell>
                  </Table.Row>
                )
              })}
            </Table.Body>
          </Table>
        )}

        <div className="flex items-center justify-between px-6 pb-6">
          <Text size="small" className="text-ui-fg-subtle">
            {count} ordini · pagina {page + 1} di {pages}
          </Text>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Precedente
            </Button>
            <Button size="small" variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
              Successiva
            </Button>
          </div>
        </div>
      </Container>
      <Toaster />
    </>
  )
}

export const config = defineRouteConfig({
  label: "Ordini CJ",
})

export default CjOrdersPage
