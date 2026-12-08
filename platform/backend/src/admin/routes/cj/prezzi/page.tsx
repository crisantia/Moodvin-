import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Checkbox,
  Container,
  Heading,
  Input,
  Switch,
  Label,
  Table,
  Text,
  toast,
  Toaster,
  usePrompt,
} from "@medusajs/ui"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  type CjPricingRow,
  useApplyCjPriceRule,
  useCjPricingSettings,
  useCjPricingVariants,
  useRefreshCjShipping,
  useSyncCjB2b,
  useUpdateCjPrices,
} from "../../../hooks/api/cj-pricing"
import {
  applyCategoryOverride,
  b2bPriceFromB2c,
  formatEur,
  formatPercent,
  formatUsd,
  landedCostEur,
  marginBreakdown,
  parseAmount,
  retailPriceFromRule,
  type PricingSettings,
} from "../../../lib/cj-pricing"
import { CategoryRulesSection } from "./category-rules"
import { PricingSettingsPanel } from "./settings-panel"

/** Regole effettive della riga: globali (anche non salvate) con la sovrascrittura della categoria. */
const effectiveSettings = (row: CjPricingRow, global: PricingSettings) =>
  row.category_rule ? applyCategoryOverride(global, row.category_rule.settings) : global

/** "Manuale" / "Categoria X" / "Globale". */
const SourceBadge = ({ row, edited }: { row: CjPricingRow; edited: boolean }) => {
  if (edited || row.source === "manual") return <Badge size="2xsmall" color="purple">Manuale</Badge>
  if (row.category_rule) {
    return (
      <Badge size="2xsmall" color="blue" className="max-w-[140px] truncate" title={row.category_rule.name}>
        {row.category_rule.name}
      </Badge>
    )
  }
  return <Badge size="2xsmall" color="grey">Globale</Badge>
}

const PAGE_SIZE = 50

/** Badge del margine: rosso sotto costo, arancio sotto il minimo. */
export const MarginBadge = ({ row, price, settings }: { row: CjPricingRow; price: number | null; settings: PricingSettings }) => {
  if (price === null || !(price > 0)) return <Text size="small">—</Text>
  const m = marginBreakdown(price, row.cost_usd, row.shipping_usd, settings)
  return (
    <div className="flex flex-col items-end gap-y-1">
      <Text size="small" weight="plus" className={`whitespace-nowrap ${m.below_cost ? "text-ui-fg-error" : ""}`}>
        {formatEur(m.margin_eur)} <span className="text-ui-fg-subtle font-normal">({formatPercent(m.margin_percent)})</span>
      </Text>
      {m.below_cost ? (
        <Badge size="2xsmall" color="red" className="whitespace-nowrap">Sotto costo</Badge>
      ) : m.below_min_margin ? (
        <Badge size="2xsmall" color="orange" className="whitespace-nowrap">Margine basso</Badge>
      ) : null}
    </div>
  )
}

const CjPricingPage = () => {
  const settingsQuery = useCjPricingSettings()
  const [preview, setPreview] = useState<PricingSettings | null>(null)
  const [q, setQ] = useState("")
  const [onlyLow, setOnlyLow] = useState(false)
  const [offset, setOffset] = useState(0)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const variants = useCjPricingVariants({ q: q || undefined, only_low_margin: onlyLow, limit: PAGE_SIZE, offset })
  const updatePrices = useUpdateCjPrices()
  const applyRule = useApplyCjPriceRule()
  const refreshShipping = useRefreshCjShipping()
  const syncB2b = useSyncCjB2b()
  const prompt = usePrompt()

  const globalSettings = preview ?? settingsQuery.data?.settings ?? variants.data?.settings ?? null
  const rows = variants.data?.variants ?? []
  const count = variants.data?.count ?? 0

  const priceOf = (row: CjPricingRow): number | null =>
    row.variant_id && edits[row.variant_id] !== undefined ? parseAmount(edits[row.variant_id]) : row.price_eur

  const changed = useMemo(
    () =>
      rows
        .filter((r) => r.variant_id && edits[r.variant_id] !== undefined)
        .map((r) => ({ row: r, amount: parseAmount(edits[r.variant_id!]) }))
        .filter((c) => c.amount !== c.row.price_eur),
    [rows, edits]
  )
  const invalid = changed.some((c) => c.amount === null || !(c.amount > 0))
  const selectable = rows.filter((r) => r.variant_id).map((r) => r.variant_id!)
  const allSelected = selectable.length > 0 && selectable.every((id) => selected.has(id))

  /** Valori calcolati di una riga, condivisi tra tabella (desktop) e schede (telefono). */
  const view = (row: CjPricingRow) => {
    const id = row.variant_id!
    const price = priceOf(row)
    const settings = globalSettings ? effectiveSettings(row, globalSettings) : null
    const rule = settings ? retailPriceFromRule(row.cost_usd, row.shipping_usd, settings) : row.rule_price_eur
    const landed = settings ? landedCostEur(row.cost_usd, row.shipping_usd, settings) : row.landed_cost_eur
    const edited = edits[id] !== undefined && parseAmount(edits[id]) !== row.price_eur
    const b2bPreview =
      settings && price !== null && price > 0 && settings.b2b_discount_percent > 0
        ? b2bPriceFromB2c(price, row.cost_usd, row.shipping_usd, settings)
        : null
    const b2bStale = (b2bPreview ?? null) !== (row.b2b_price_eur ?? null)
    return { id, price, settings, rule, landed, edited, b2bPreview, b2bStale }
  }

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const onSave = () => {
    if (invalid) return toast.error("Ci sono prezzi non validi: devono essere maggiori di zero.")
    updatePrices.mutate(
      changed.map((c) => ({ variant_id: c.row.variant_id!, amount: c.amount! })),
      {
        onSuccess: (r) => {
          toast.success(`Prezzi aggiornati: ${r.updated}`)
          setEdits({})
        },
        onError: (e) => toast.error(e.message),
      }
    )
  }

  const onApplyRule = async () => {
    const ids = [...selected]
    const manual = rows.filter((r) => r.variant_id && selected.has(r.variant_id) && r.manual_price).length
    const ok = await prompt({
      title: "Applicare la regola?",
      description:
        `Il prezzo di ${ids.length} varianti diventa quello delle regole salvate (categoria o globale)` +
        `${preview ? ", non quello dell'anteprima non salvata" : ""}.` +
        (manual ? ` ${manual} hanno un prezzo manuale: torneranno alla regola.` : "") +
        " Anche i prezzi B2B si riallineano.",
      confirmText: "Applica",
      cancelText: "Annulla",
    })
    if (!ok) return
    applyRule.mutate({ variant_ids: ids, override_manual: true }, {
      onSuccess: (r) => {
        toast.success(`Prezzi aggiornati con la regola: ${r.updated} (B2B: ${r.b2b_updated})`)
        setSelected(new Set())
        setEdits((e) => Object.fromEntries(Object.entries(e).filter(([id]) => !ids.includes(id))))
      },
      onError: (e) => toast.error(e.message),
    })
  }

  const onSyncB2b = () =>
    syncB2b.mutate(undefined, {
      onSuccess: (r) => toast.success(`Prezzi B2B riallineati: ${r.b2b_updated}`),
      onError: (e) => toast.error(e.message),
    })

  const onShipping = () => {
    const ids = [...selected]
    refreshShipping.mutate(ids.length ? { variant_ids: ids, limit: 100 } : { limit: 20 }, {
      onSuccess: (r) => {
        if (r.quota_exhausted) toast.warning("Quota giornaliera CJ esaurita: alcune stime mancano, riprova domani.")
        else if (!r.products) toast.info("Tutte le spedizioni sono già aggiornate (meno di 7 giorni).")
        else toast.success(`Spedizioni stimate per ${r.updated} varianti (${r.products} prodotti, ${r.calls} chiamate CJ).`)
      },
      onError: (e) => toast.error(e.message),
    })
  }

  return (
    <div className="flex flex-col gap-y-3">
      <Toaster />
      <Container className="flex flex-col gap-y-1 px-4 py-4 sm:px-6">
        <Heading level="h1">Prezzi e margini</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Costi CJ, spedizione stimata verso l'Italia e guadagno reale per ogni variante. Prezzi in euro IVA inclusa.{" "}
          <Link to="/cj" className="text-ui-fg-interactive">
            Torna a CJdropshipping
          </Link>
        </Text>
      </Container>

      {settingsQuery.data && (
        <PricingSettingsPanel settings={settingsQuery.data.settings} onPreview={(s, dirty) => setPreview(dirty ? s : null)} />
      )}

      {globalSettings && <CategoryRulesSection global={globalSettings} />}

      <Container className="flex flex-col gap-y-3 p-0">
        <div className="flex flex-col gap-3 px-4 pt-4 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Input
              size="small"
              type="search"
              placeholder="Cerca prodotto, variante o SKU"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setOffset(0)
              }}
              className="sm:w-72"
            />
            <div className="flex items-center gap-x-2">
              <Switch
                id="only-low"
                checked={onlyLow}
                onCheckedChange={(v) => {
                  setOnlyLow(v)
                  setOffset(0)
                }}
              />
              <Label htmlFor="only-low" size="small">
                Solo margine basso
              </Label>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" isLoading={syncB2b.isPending} onClick={onSyncB2b}>
              Riallinea B2B
            </Button>
            <Button size="small" variant="secondary" isLoading={refreshShipping.isPending} onClick={onShipping}>
              Calcola spedizioni{selected.size ? ` (${selected.size})` : ""}
            </Button>
            <Button size="small" variant="secondary" disabled={!selected.size} isLoading={applyRule.isPending} onClick={onApplyRule}>
              Applica regola{selected.size ? ` (${selected.size})` : ""}
            </Button>
            <Button size="small" disabled={!changed.length || invalid} isLoading={updatePrices.isPending} onClick={onSave}>
              Salva prezzi{changed.length ? ` (${changed.length})` : ""}
            </Button>
          </div>
        </div>
        <Text size="xsmall" className="px-4 text-ui-fg-muted sm:px-6">
          “Calcola spedizioni” senza selezione aggiorna fino a 20 prodotti con stime mancanti o più vecchie di 7 giorni
          (fino a 5 chiamate CJ per prodotto, 10 punti di quota ciascuna).
        </Text>

        {/* Telefono: una scheda per variante, con prezzo e margine sempre visibili. */}
        {rows.length > 0 && (
          <label className="flex items-center gap-x-3 border-b px-4 py-3 md:hidden">
            <Checkbox
              aria-label="Seleziona tutte"
              checked={allSelected}
              onCheckedChange={() => setSelected(allSelected ? new Set() : new Set(selectable))}
            />
            <Text size="small" className="text-ui-fg-subtle">
              Seleziona tutte{selected.size ? ` (${selected.size} selezionate)` : ""}
            </Text>
          </label>
        )}
        <ul className="divide-y md:hidden">
          {rows.map((row) => {
            const { id, price, settings, rule, landed, edited, b2bPreview, b2bStale } = view(row)
            return (
              <li key={row.cj_variant_id} className="flex flex-col gap-y-3 px-4 py-4">
                <div className="flex items-start gap-x-3">
                  <Checkbox
                    className="mt-1"
                    aria-label="Seleziona"
                    checked={selected.has(id)}
                    onCheckedChange={() => toggle(id)}
                  />
                  {row.thumbnail && <img src={row.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link to={`/products/${row.product_id}`} className="truncate text-ui-fg-base hover:underline">
                      {row.product_title}
                    </Link>
                    <Text size="xsmall" className="truncate text-ui-fg-subtle">
                      {[row.variant_title, row.sku].filter(Boolean).join(" · ")}
                    </Text>
                    {row.stock !== null && (
                      <Text size="xsmall" className="text-ui-fg-muted">
                        {row.stock} disponibili
                      </Text>
                    )}
                  </div>
                </div>
                <dl className="grid grid-cols-3 gap-2 text-ui-fg-subtle txt-compact-xsmall">
                  <div>
                    <dt>Costo CJ</dt>
                    <dd className="text-ui-fg-base">{formatUsd(row.cost_usd)}</dd>
                  </div>
                  <div>
                    <dt>Spedizione</dt>
                    <dd className="text-ui-fg-base">{row.shipping_usd === null ? "da calcolare" : formatUsd(row.shipping_usd)}</dd>
                  </div>
                  <div>
                    <dt>Costo totale</dt>
                    <dd className="text-ui-fg-base">{formatEur(landed)}</dd>
                  </div>
                </dl>
                <div className="flex items-end justify-between gap-x-3">
                  <div className="flex flex-col gap-y-1">
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      Tuo prezzo (€)
                    </Text>
                    <Input
                      size="small"
                      inputMode="decimal"
                      aria-label="Prezzo in euro"
                      className={`w-28 text-right ${edited ? "border-ui-border-interactive" : ""}`}
                      value={edits[id] ?? (row.price_eur === null ? "" : String(row.price_eur).replace(".", ","))}
                      onChange={(e) => setEdits((s) => ({ ...s, [id]: e.target.value }))}
                    />
                  </div>
                  <div className="flex flex-col items-end gap-y-1">
                    {settings && <MarginBadge row={row} price={price} settings={settings} />}
                    <button
                      type="button"
                      className="text-ui-fg-interactive txt-compact-xsmall"
                      onClick={() => setEdits((s) => ({ ...s, [id]: String(rule).replace(".", ",") }))}
                    >
                      Usa regola: {formatEur(rule)}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-x-2">
                  <SourceBadge row={row} edited={edited} />
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    B2B: {row.b2b_price_eur === null ? "= B2C" : formatEur(row.b2b_price_eur)}
                    {b2bStale ? ` → ${b2bPreview === null ? "= B2C" : formatEur(b2bPreview)}` : ""}
                  </Text>
                </div>
              </li>
            )
          })}
          {!rows.length && (
            <li>
              <Text size="small" className="py-6 text-center text-ui-fg-subtle">
                {variants.isLoading ? "Caricamento…" : "Nessuna variante CJ trovata."}
              </Text>
            </li>
          )}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell className="w-8">
                  <Checkbox
                    aria-label="Seleziona tutte"
                    checked={allSelected}
                    onCheckedChange={() => setSelected(allSelected ? new Set() : new Set(selectable))}
                  />
                </Table.HeaderCell>
                <Table.HeaderCell>Prodotto / variante</Table.HeaderCell>
                <Table.HeaderCell className="whitespace-nowrap text-right">Costo CJ</Table.HeaderCell>
                <Table.HeaderCell className="whitespace-nowrap text-right">Spedizione</Table.HeaderCell>
                <Table.HeaderCell className="whitespace-nowrap text-right">Costo totale</Table.HeaderCell>
                <Table.HeaderCell className="whitespace-nowrap">Regola applicata</Table.HeaderCell>
                <Table.HeaderCell className="whitespace-nowrap text-right">Tuo prezzo (€)</Table.HeaderCell>
                <Table.HeaderCell className="whitespace-nowrap text-right">Margine</Table.HeaderCell>
                <Table.HeaderCell className="whitespace-nowrap text-right">Prezzo B2B</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((row) => {
                const { id, price, settings, rule, landed, edited, b2bPreview, b2bStale } = view(row)
                return (
                  <Table.Row key={row.cj_variant_id}>
                    <Table.Cell>
                      <Checkbox aria-label="Seleziona" checked={selected.has(id)} onCheckedChange={() => toggle(id)} />
                    </Table.Cell>
                    <Table.Cell className="min-w-[180px] max-w-[320px]">
                      <div className="flex items-center gap-x-2 py-1">
                        {row.thumbnail && <img src={row.thumbnail} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />}
                        <div className="flex min-w-0 flex-col">
                          <Link to={`/products/${row.product_id}`} className="truncate text-ui-fg-base hover:underline">
                            {row.product_title}
                          </Link>
                          <Text size="xsmall" className="truncate text-ui-fg-subtle">
                            {[row.variant_title, row.sku].filter(Boolean).join(" · ")}
                            {row.stock !== null ? ` · ${row.stock} disp.` : ""}
                          </Text>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell className="text-right">{formatUsd(row.cost_usd)}</Table.Cell>
                    <Table.Cell className="text-right" title={row.shipping_logistic ?? undefined}>
                      {row.shipping_usd === null ? (
                        <Badge size="2xsmall" color="grey" className="whitespace-nowrap">da calcolare</Badge>
                      ) : (
                        formatUsd(row.shipping_usd)
                      )}
                    </Table.Cell>
                    <Table.Cell className="text-right">{formatEur(landed)}</Table.Cell>
                    <Table.Cell>
                      <SourceBadge row={row} edited={edited} />
                    </Table.Cell>
                    <Table.Cell className="text-right">
                      <div className="flex flex-col items-end gap-y-1 py-1">
                        <Input
                          size="small"
                          inputMode="decimal"
                          aria-label="Prezzo in euro"
                          className={`w-24 text-right ${edited ? "border-ui-border-interactive" : ""}`}
                          value={edits[id] ?? (row.price_eur === null ? "" : String(row.price_eur).replace(".", ","))}
                          onChange={(e) => setEdits((s) => ({ ...s, [id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="text-ui-fg-interactive txt-compact-xsmall"
                          title="Usa il prezzo suggerito dalla regola"
                          onClick={() => setEdits((s) => ({ ...s, [id]: String(rule).replace(".", ",") }))}
                        >
                          Regola: {formatEur(rule)}
                        </button>
                      </div>
                    </Table.Cell>
                    <Table.Cell className="text-right">
                      {settings && <MarginBadge row={row} price={price} settings={settings} />}
                    </Table.Cell>
                    <Table.Cell className="text-right">
                      <div className="flex flex-col items-end">
                        <Text size="small">{row.b2b_price_eur === null ? "= B2C" : formatEur(row.b2b_price_eur)}</Text>
                        {b2bStale && (
                          <Text size="xsmall" className="text-ui-fg-muted" title="Valore dopo il salvataggio o il riallineamento B2B">
                            → {b2bPreview === null ? "= B2C" : formatEur(b2bPreview)}
                          </Text>
                        )}
                      </div>
                    </Table.Cell>
                  </Table.Row>
                )
              })}
              {!rows.length && (
                <Table.Row>
                  <td colSpan={9}>
                    <Text size="small" className="py-6 text-center text-ui-fg-subtle">
                      {variants.isLoading ? "Caricamento…" : "Nessuna variante CJ trovata."}
                    </Text>
                  </td>
                </Table.Row>
              )}
            </Table.Body>
          </Table>
        </div>
        <div className="flex items-center justify-between gap-2 px-4 pb-4 sm:px-6">
          <Text size="small" className="text-ui-fg-subtle">
            {count ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, count)} di ${count}` : ""}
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
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Prezzi e margini",
})

export default CjPricingPage
