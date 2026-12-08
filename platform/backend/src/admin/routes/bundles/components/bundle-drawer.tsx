import { XMark } from "@medusajs/icons"
import { Badge, Button, Drawer, Input, Label, Select, Switch, Text, toast } from "@medusajs/ui"
import { useEffect, useMemo, useState } from "react"
import { Thumbnail } from "../../../components/common/thumbnail"
import {
  type AdminBundle,
  type AdminBundleInput,
  type PickerProduct,
  useBundleFloorCheck,
  usePickerProducts,
  useSaveBundle,
} from "../../../hooks/api/bundles"
import { MAX_COMPANIONS, validateBundle } from "../../../../utils/bundle/rules"
import { formatEur } from "../../../lib/cj-pricing"

/** Riga del modulo: prodotto con titolo e varianti per la scelta. */
type FormItem = {
  product_id: string
  title: string
  thumbnail: string | null
  variants: { id: string; title: string | null }[]
  variant_id: string | null
  quantity: number
  is_main: boolean
}

const ANY_VARIANT = "__any__"

/** "2026-12-08T10:00:00.000Z" → "2026-12-08" (campo data); vuoto → null. */
const toDay = (v: string | null) => (v ? v.slice(0, 10) : "")
const fromDay = (v: string, endOfDay = false) => (v ? new Date(`${v}T${endOfDay ? "23:59:59" : "00:00:00"}`).toISOString() : null)

const fromBundle = (b: AdminBundle): FormItem[] =>
  b.items.map((i) => ({
    product_id: i.product_id,
    title: i.product?.title ?? i.product_id,
    thumbnail: i.product?.thumbnail ?? null,
    variants: i.variant ? [{ id: i.variant.id, title: i.variant.title }] : [],
    variant_id: i.variant_id,
    quantity: i.quantity,
    is_main: i.is_main,
  }))

/** Valore che cambia solo dopo `ms` di pausa (per non chiamare l'API a ogni tasto). */
const useDebounced = <T,>(value: T, ms = 400): T => {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  bundle?: AdminBundle | null
  /** Prodotto principale proposto (nuovo bundle dalla pagina prodotto). */
  initialMain?: PickerProduct | null
}

export const BundleDrawer = ({ open, onOpenChange, bundle, initialMain }: Props) => {
  const [title, setTitle] = useState("")
  const [active, setActive] = useState(true)
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage")
  const [discountValue, setDiscountValue] = useState("10")
  const [startsAt, setStartsAt] = useState("")
  const [endsAt, setEndsAt] = useState("")
  const [items, setItems] = useState<FormItem[]>([])
  const [search, setSearch] = useState("")
  const save = useSaveBundle()

  // Ricarica il modulo a ogni apertura.
  useEffect(() => {
    if (!open) return
    setTitle(bundle?.title ?? "")
    setActive(bundle?.active ?? true)
    setDiscountType(bundle?.discount_type ?? "percentage")
    setDiscountValue(String(bundle?.discount_value ?? 10))
    setStartsAt(toDay(bundle?.starts_at ?? null))
    setEndsAt(toDay(bundle?.ends_at ?? null))
    setItems(
      bundle
        ? fromBundle(bundle)
        : initialMain
          ? [{ product_id: initialMain.id, title: initialMain.title, thumbnail: initialMain.thumbnail, variants: initialMain.variants, variant_id: null, quantity: 1, is_main: true }]
          : []
    )
    setSearch("")
  }, [open, bundle, initialMain])

  const debouncedSearch = useDebounced(search)
  const { data: picker, isFetching } = usePickerProducts(debouncedSearch)

  // Varianti complete per i prodotti già nel bundle (in modifica arriva solo quella scelta).
  const pickerById = useMemo(() => new Map((picker?.products ?? []).map((p) => [p.id, p])), [picker])

  const value = Number(discountValue.replace(",", "."))
  const input: AdminBundleInput = {
    title,
    active,
    discount_type: discountType,
    discount_value: Number.isFinite(value) ? value : 0,
    starts_at: fromDay(startsAt),
    ends_at: fromDay(endsAt, true),
    items: items.map((i) => ({ product_id: i.product_id, variant_id: i.variant_id, quantity: i.quantity, is_main: i.is_main })),
  }
  const errors = validateBundle(input)
  const checkBody = useDebounced(
    items.length ? { discount_type: input.discount_type, discount_value: input.discount_value, items: input.items } : null
  )
  const { data: check } = useBundleFloorCheck(checkBody)

  const addProduct = (p: PickerProduct) => {
    if (items.some((i) => i.product_id === p.id && !i.variant_id)) return
    setItems((cur) => [
      ...cur,
      { product_id: p.id, title: p.title, thumbnail: p.thumbnail, variants: p.variants, variant_id: null, quantity: 1, is_main: cur.length === 0 },
    ])
  }
  const update = (index: number, patch: Partial<FormItem>) =>
    setItems((cur) => cur.map((i, idx) => (idx === index ? { ...i, ...patch } : patch.is_main ? { ...i, is_main: false } : i)))
  const remove = (index: number) =>
    setItems((cur) => {
      const next = cur.filter((_, idx) => idx !== index)
      if (next.length && !next.some((i) => i.is_main)) next[0] = { ...next[0], is_main: true }
      return next
    })

  const onSave = async () => {
    if (errors.length) return
    await save.mutateAsync(
      { id: bundle?.id, ...input },
      {
        onSuccess: () => {
          toast.success(bundle ? "Bundle aggiornato" : "Bundle creato")
          onOpenChange(false)
        },
        onError: (e) => toast.error(e.message),
      }
    )
  }

  const companions = items.filter((i) => !i.is_main).length

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content className="w-full max-w-full sm:max-w-xl">
        <Drawer.Header>
          <Drawer.Title>{bundle ? "Modifica bundle" : "Nuovo bundle"}</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-y-5 overflow-y-auto p-4 sm:p-6">
          <div className="flex flex-col gap-y-2">
            <Label htmlFor="bundle-title">Titolo (interno)</Label>
            <Input id="bundle-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Es. Ciotola + tappetino" />
          </div>

          <div className="flex items-center justify-between gap-x-3">
            <Label htmlFor="bundle-active">Attivo</Label>
            <Switch id="bundle-active" checked={active} onCheckedChange={setActive} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-y-2">
              <Label>Tipo di sconto</Label>
              <Select value={discountType} onValueChange={(v) => setDiscountType(v as "percentage" | "fixed")}>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="percentage">Percentuale</Select.Item>
                  <Select.Item value="fixed">Importo fisso per set (€)</Select.Item>
                </Select.Content>
              </Select>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="bundle-value">{discountType === "percentage" ? "Sconto %" : "Sconto € (IVA inclusa)"}</Label>
              <Input id="bundle-value" inputMode="decimal" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="bundle-start">Dal (facoltativo)</Label>
              <Input id="bundle-start" type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="bundle-end">Al (facoltativo)</Label>
              <Input id="bundle-end" type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-col gap-y-2">
            <div className="flex items-center justify-between">
              <Label>Articoli</Label>
              <Text size="xsmall" className="text-ui-fg-subtle">
                1 principale + {companions}/{MAX_COMPANIONS} abbinati
              </Text>
            </div>
            {!items.length && (
              <Text size="small" className="text-ui-fg-subtle">
                Cerca un prodotto qui sotto: il primo diventa il principale.
              </Text>
            )}
            <div className="flex flex-col divide-y divide-ui-border-base rounded-md border border-ui-border-base">
              {items.map((item, index) => {
                const variants = pickerById.get(item.product_id)?.variants ?? item.variants
                const row = check?.rows.find((r) => r.index === index)
                const line = check?.lines[index]
                return (
                  <div key={`${item.product_id}-${index}`} className="flex flex-col gap-2 p-3">
                    <div className="flex items-center gap-x-2">
                      <Thumbnail src={item.thumbnail} alt={item.title} />
                      <Text size="small" weight="plus" className="min-w-0 flex-1 truncate" title={item.title}>
                        {item.title}
                      </Text>
                      {item.is_main ? <Badge size="2xsmall" color="blue">Principale</Badge> : null}
                      <Button variant="transparent" size="small" onClick={() => remove(index)} aria-label="Rimuovi">
                        <XMark />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_80px_auto]">
                      <Select
                        value={item.variant_id ?? ANY_VARIANT}
                        onValueChange={(v) => update(index, { variant_id: v === ANY_VARIANT ? null : v })}
                      >
                        <Select.Trigger>
                          <Select.Value />
                        </Select.Trigger>
                        <Select.Content>
                          <Select.Item value={ANY_VARIANT}>Qualsiasi variante</Select.Item>
                          {variants.map((v) => (
                            <Select.Item key={v.id} value={v.id}>
                              {v.title ?? v.id}
                            </Select.Item>
                          ))}
                        </Select.Content>
                      </Select>
                      <Input
                        type="number"
                        min={1}
                        max={20}
                        aria-label="Quantità"
                        value={item.quantity}
                        onChange={(e) => update(index, { quantity: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
                      />
                      {!item.is_main && (
                        <Button variant="secondary" size="small" onClick={() => update(index, { is_main: true })}>
                          Rendi principale
                        </Button>
                      )}
                    </div>
                    {row && line && (
                      <Text size="xsmall" className={line.breach ? "text-ui-fg-error" : "text-ui-fg-subtle"}>
                        {formatEur(row.price_eur)} → {formatEur(line.discounted_unit)} al pezzo
                        {row.is_cj ? ` · prezzo minimo CJ ${formatEur(line.floor_unit)}` : ""}
                        {line.breach ? " · sotto il minimo: il carrello limiterà lo sconto" : ""}
                      </Text>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {companions < MAX_COMPANIONS && (
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="bundle-search">Aggiungi prodotto</Label>
              <Input id="bundle-search" type="search" placeholder="Cerca per nome" value={search} onChange={(e) => setSearch(e.target.value)} />
              <div className="flex max-h-60 flex-col divide-y divide-ui-border-base overflow-y-auto rounded-md border border-ui-border-base">
                {(picker?.products ?? []).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="flex items-center gap-x-2 p-2 text-left hover:bg-ui-bg-base-hover"
                    onClick={() => addProduct(p)}
                  >
                    <Thumbnail src={p.thumbnail} alt={p.title} />
                    <Text size="small" className="min-w-0 flex-1 truncate">
                      {p.title}
                    </Text>
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      {p.variants.length} var.
                    </Text>
                  </button>
                ))}
                {!isFetching && !picker?.products.length && (
                  <Text size="small" className="p-2 text-ui-fg-subtle">
                    Nessun prodotto
                  </Text>
                )}
              </div>
            </div>
          )}

          {check && items.length > 1 && (
            <div className="flex flex-col gap-y-1 rounded-md bg-ui-bg-subtle p-3">
              <Text size="small">
                Somma {formatEur(check.requested.subtotal)} · bundle {formatEur(check.effective.total)} · risparmio{" "}
                {formatEur(check.effective.discount)}
              </Text>
              {check.breach && (
                <Text size="small" className="text-ui-fg-error">
                  Attenzione: lo sconto porta almeno un prodotto CJ sotto il prezzo minimo (costo totale + margine minimo).
                  Il carrello sposterà lo sconto sugli altri articoli o lo ridurrà
                  {check.effective.discount < check.requested.discount
                    ? ` (risparmio reale ${formatEur(check.effective.discount)} invece di ${formatEur(check.requested.discount)})`
                    : ""}
                  .
                </Text>
              )}
              <Text size="xsmall" className="text-ui-fg-subtle">
                Prezzi base in euro IVA inclusa; se la variante non è fissata si mostra la più a rischio.
              </Text>
            </div>
          )}

          {errors.length > 0 && items.length > 0 && (
            <ul className="list-disc pl-5">
              {errors.map((e) => (
                <li key={e}>
                  <Text size="small" className="text-ui-fg-error">
                    {e}
                  </Text>
                </li>
              ))}
            </ul>
          )}
        </Drawer.Body>
        <Drawer.Footer className="flex flex-wrap gap-2">
          <Drawer.Close asChild>
            <Button variant="secondary" size="small">
              Annulla
            </Button>
          </Drawer.Close>
          <Button size="small" onClick={onSave} isLoading={save.isPending} disabled={errors.length > 0}>
            Salva
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}

