import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowPath, MagnifyingGlass, ShoppingBag } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Table, Text, toast, Toaster } from "@medusajs/ui"
import { FormEvent, useState } from "react"
import {
  CjCatalogItem,
  useCjCatalog,
  useCjImportedProducts,
  useCjImportProduct,
  useCjSyncInventory,
} from "./hooks"

const usd = (value: number | null) =>
  value == null ? "—" : new Intl.NumberFormat("it-IT", { style: "currency", currency: "USD" }).format(value)

const dateTime = (value: string | null) =>
  value ? new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)) : "mai"

const productLink = (id: string) => `/app/products/${id}`

/** Catalogo CJ: ricerca e importazione dei prodotti. */
const CatalogSection = () => {
  const [draft, setDraft] = useState("")
  const [search, setSearch] = useState<{ q: string; page: number } | null>(null)
  const { data, isFetching, error } = useCjCatalog(search?.q ?? "", search?.page ?? 1, !!search)
  const importProduct = useCjImportProduct()
  const [importingId, setImportingId] = useState<string | null>(null)

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    setSearch({ q: draft.trim(), page: 1 })
  }

  const onImport = (item: CjCatalogItem) => {
    setImportingId(item.id)
    importProduct.mutate(
      { pid: item.id, status: "draft" },
      {
        onSuccess: (result) => {
          toast.success(result.created ? "Prodotto importato" : "Prodotto già importato", {
            description: result.created
              ? "Creato come bozza: controlla prezzi e testi, poi pubblicalo."
              : "Questo prodotto CJ era già nel catalogo.",
            action: {
              label: "Apri",
              altText: "Apri il prodotto",
              onClick: () => window.location.assign(productLink(result.product_id)),
            },
          })
        },
        onError: (err) => toast.error("Importazione non riuscita", { description: err.message }),
        onSettled: () => setImportingId(null),
      }
    )
  }

  return (
    <Container className="flex flex-col gap-4 p-4 small:p-6">
      <div>
        <Heading level="h2">Catalogo CJ</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Cerca un prodotto e importalo: viene creato come bozza con prezzi calcolati dalla regola di ricarico.
        </Text>
      </div>

      <form onSubmit={onSearch} className="flex flex-col gap-2 xsmall:flex-row">
        <Input
          placeholder="Es. dog harness, cat bowl…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="flex-1"
          aria-label="Cerca nel catalogo CJ"
        />
        <Button type="submit" variant="secondary" isLoading={isFetching}>
          <MagnifyingGlass />
          Cerca
        </Button>
      </form>

      {error && (
        <Text className="text-ui-fg-error" size="small">
          {error.message}
        </Text>
      )}

      {data && (
        <>
          <Text size="small" className="text-ui-fg-subtle">
            {data.total} risultati · pagina {data.page} di {Math.max(data.total_pages, 1)}
          </Text>
          <div className="grid grid-cols-1 gap-3 xsmall:grid-cols-2 medium:grid-cols-4">
            {data.products.map((item) => (
              <div key={item.id} className="flex flex-col gap-2 rounded-lg border border-ui-border-base p-3">
                <div className="aspect-square w-full overflow-hidden rounded-md bg-ui-bg-subtle">
                  {item.image && (
                    <img src={item.image} alt={item.name} loading="lazy" className="h-full w-full object-contain" />
                  )}
                </div>
                <Text size="small" className="line-clamp-2 min-h-[2.5rem]" title={item.name}>
                  {item.name}
                </Text>
                <div className="flex items-center justify-between">
                  <Text size="small" weight="plus">
                    {usd(item.price_usd)}
                  </Text>
                  <Badge size="2xsmall" color={item.stock ? "green" : "grey"}>
                    {item.stock ?? 0} pz
                  </Badge>
                </div>
                <Button
                  size="small"
                  className="mt-auto w-full"
                  onClick={() => onImport(item)}
                  isLoading={importingId === item.id}
                  disabled={!!importingId && importingId !== item.id}
                >
                  Importa
                </Button>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              size="small"
              variant="secondary"
              disabled={!search || search.page <= 1 || isFetching}
              onClick={() => search && setSearch({ ...search, page: search.page - 1 })}
            >
              Precedente
            </Button>
            <Button
              size="small"
              variant="secondary"
              disabled={!search || data.page >= data.total_pages || isFetching}
              onClick={() => search && setSearch({ ...search, page: search.page + 1 })}
            >
              Successiva
            </Button>
          </div>
        </>
      )}
    </Container>
  )
}

/** Prodotti già importati e sincronizzazione manuale delle giacenze. */
const ImportedSection = () => {
  const { data, isPending, error } = useCjImportedProducts()
  const sync = useCjSyncInventory()

  const onSync = () =>
    sync.mutate(undefined, {
      onSuccess: (r) =>
        r.quota_exhausted
          ? toast.warning("Quota CJ esaurita", { description: `Aggiornate ${r.updated} varianti, riprova domani.` })
          : toast.success("Giacenze sincronizzate", {
              description: `${r.updated} varianti aggiornate${r.failed ? `, ${r.failed} errori` : ""}.`,
            }),
      onError: (err) => toast.error("Sincronizzazione non riuscita", { description: err.message }),
    })

  return (
    <Container className="flex flex-col gap-4 p-0 overflow-hidden">
      <div className="flex flex-col gap-2 p-4 small:flex-row small:items-center small:justify-between small:p-6">
        <div>
          <Heading level="h2">Prodotti importati</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Le giacenze si aggiornano da sole ogni 6 ore.
          </Text>
        </div>
        <Button size="small" variant="secondary" onClick={onSync} isLoading={sync.isPending}>
          <ArrowPath />
          Sincronizza giacenze
        </Button>
      </div>

      {isPending && <Text className="px-6 pb-6">Caricamento…</Text>}
      {error && <Text className="px-6 pb-6 text-ui-fg-error">{error.message}</Text>}
      {data && !data.products.length && (
        <Text className="px-6 pb-6 text-ui-fg-subtle">Nessun prodotto importato.</Text>
      )}
      {!!data?.products.length && (
        <div className="overflow-x-auto">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Prodotto</Table.HeaderCell>
                <Table.HeaderCell>PID CJ</Table.HeaderCell>
                <Table.HeaderCell>Varianti</Table.HeaderCell>
                <Table.HeaderCell>Giacenza</Table.HeaderCell>
                <Table.HeaderCell>Ultima sincronizzazione</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.products.map((p) => (
                <Table.Row key={p.id}>
                  <Table.Cell className="max-w-[18rem] truncate">
                    {p.product_id ? (
                      <a href={productLink(p.product_id)} className="text-ui-fg-interactive hover:underline" title={p.name}>
                        {p.name}
                      </a>
                    ) : (
                      p.name
                    )}
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs">{p.cj_pid}</Table.Cell>
                  <Table.Cell>{p.variants_count}</Table.Cell>
                  <Table.Cell>
                    {p.stock} <span className="text-ui-fg-muted">({p.from_country_code})</span>
                  </Table.Cell>
                  <Table.Cell>{dateTime(p.last_synced_at)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
      )}
    </Container>
  )
}

const CjDropshippingPage = () => (
  <div className="flex flex-col gap-4">
    <Toaster />
    <Container className="p-4 small:p-6">
      <Heading>CJdropshipping</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        Importa prodotti dal catalogo CJ. Gli ordini dei clienti con prodotti CJ vengono inviati a CJ in automatico.
      </Text>
    </Container>
    <CatalogSection />
    <ImportedSection />
  </div>
)

export const config = defineRouteConfig({
  label: "CJdropshipping",
  icon: ShoppingBag,
})

export default CjDropshippingPage
