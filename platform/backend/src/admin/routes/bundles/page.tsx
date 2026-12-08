import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Gift } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Switch, Text, toast, Toaster, usePrompt } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Thumbnail } from "../../components/common/thumbnail"
import { type AdminBundle, useBundles, useDeleteBundle, useToggleBundle } from "../../hooks/api/bundles"
import { BundleDrawer } from "./components/bundle-drawer"

const PAGE_SIZE = 20

const STATUS: Record<AdminBundle["status"], { label: string; color: "green" | "grey" | "blue" | "orange" }> = {
  active: { label: "Attivo", color: "green" },
  inactive: { label: "Spento", color: "grey" },
  scheduled: { label: "Programmato", color: "blue" },
  expired: { label: "Scaduto", color: "orange" },
}

const discountLabel = (b: AdminBundle) =>
  b.discount_type === "percentage"
    ? `-${b.discount_value.toLocaleString("it-IT")}%`
    : `-${b.discount_value.toLocaleString("it-IT", { style: "currency", currency: b.currency_code.toUpperCase() })} per set`

const dateLabel = (b: AdminBundle) => {
  const f = (d: string) => new Date(d).toLocaleDateString("it-IT")
  if (b.starts_at && b.ends_at) return `${f(b.starts_at)} – ${f(b.ends_at)}`
  if (b.starts_at) return `dal ${f(b.starts_at)}`
  if (b.ends_at) return `fino al ${f(b.ends_at)}`
  return null
}

/** Admin → "Bundle": lista dei bundle "Spesso comprati insieme" con crea/modifica nel cassetto. */
const BundlesPage = () => {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState("")
  const [offset, setOffset] = useState(0)
  const [editing, setEditing] = useState<AdminBundle | null>(null)
  const [open, setOpen] = useState(false)
  const { data, isLoading } = useBundles({ q: q || undefined, limit: PAGE_SIZE, offset })
  const toggle = useToggleBundle()
  const remove = useDeleteBundle()
  const prompt = usePrompt()

  // Link dal widget prodotto: /bundles?id=bndl_... apre direttamente il bundle.
  const openId = params.get("id")
  const { data: linked } = useBundles({ limit: 100 }, !!openId)
  useEffect(() => {
    if (!openId || !linked) return
    const b = linked.bundles.find((x) => x.id === openId)
    if (b) {
      setEditing(b)
      setOpen(true)
    }
    setParams({}, { replace: true })
  }, [openId, linked, setParams])

  const onDelete = async (b: AdminBundle) => {
    const ok = await prompt({
      title: "Eliminare il bundle?",
      description: `"${b.title}" sparirà dallo storefront e lo sconto dai carrelli aperti.`,
      confirmText: "Elimina",
      cancelText: "Annulla",
    })
    if (!ok) return
    remove.mutate(b.id, { onSuccess: () => toast.success("Bundle eliminato"), onError: (e) => toast.error(e.message) })
  }

  const bundles = data?.bundles ?? []
  const count = data?.count ?? 0

  return (
    <Container className="flex flex-col p-0">
      <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Heading>Bundle</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            "Spesso comprati insieme": prodotto principale + 1–4 abbinati con sconto.
          </Text>
        </div>
        <div className="flex gap-2">
          <Input
            type="search"
            size="small"
            placeholder="Cerca"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setOffset(0)
            }}
            className="w-full sm:w-48"
          />
          <Button
            size="small"
            variant="secondary"
            onClick={() => {
              setEditing(null)
              setOpen(true)
            }}
          >
            Nuovo
          </Button>
        </div>
      </div>

      <div className="flex flex-col divide-y divide-ui-border-base border-t border-ui-border-base">
        {isLoading && <Text className="px-6 py-4 text-ui-fg-subtle">Caricamento…</Text>}
        {!isLoading && !bundles.length && <Text className="px-6 py-4 text-ui-fg-subtle">Nessun bundle.</Text>}
        {bundles.map((b) => (
          <div key={b.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-6">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Text weight="plus" className="truncate">
                  {b.title}
                </Text>
                <Badge size="2xsmall" color={STATUS[b.status].color}>
                  {STATUS[b.status].label}
                </Badge>
                <Badge size="2xsmall">{discountLabel(b)}</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {b.items.map((i, idx) => (
                  <span key={i.id} className="flex items-center gap-1">
                    {idx > 0 && <span className="text-ui-fg-muted">+</span>}
                    <Thumbnail src={i.product?.thumbnail} alt={i.product?.title} />
                    <Text size="xsmall" className="max-w-[120px] truncate text-ui-fg-subtle" title={i.product?.title}>
                      {i.quantity > 1 ? `${i.quantity}× ` : ""}
                      {i.product?.title ?? i.product_id}
                      {i.variant?.title ? ` (${i.variant.title})` : ""}
                    </Text>
                  </span>
                ))}
              </div>
              {dateLabel(b) && (
                <Text size="xsmall" className="text-ui-fg-subtle">
                  {dateLabel(b)}
                </Text>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={b.active}
                aria-label="Attivo"
                onCheckedChange={(active) => toggle.mutate({ id: b.id, active }, { onError: (e) => toast.error(e.message) })}
              />
              <Button
                size="small"
                variant="secondary"
                onClick={() => {
                  setEditing(b)
                  setOpen(true)
                }}
              >
                Modifica
              </Button>
              <Button size="small" variant="transparent" onClick={() => onDelete(b)}>
                Elimina
              </Button>
            </div>
          </div>
        ))}
      </div>

      {count > PAGE_SIZE && (
        <div className="flex items-center justify-between border-t border-ui-border-base px-4 py-3 sm:px-6">
          <Text size="small" className="text-ui-fg-subtle">
            {offset + 1}–{Math.min(offset + PAGE_SIZE, count)} di {count}
          </Text>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
              Indietro
            </Button>
            <Button size="small" variant="secondary" disabled={offset + PAGE_SIZE >= count} onClick={() => setOffset(offset + PAGE_SIZE)}>
              Avanti
            </Button>
          </div>
        </div>
      )}

      <BundleDrawer open={open} onOpenChange={setOpen} bundle={editing} />
      <Toaster />
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Bundle",
  icon: Gift,
})

export default BundlesPage
