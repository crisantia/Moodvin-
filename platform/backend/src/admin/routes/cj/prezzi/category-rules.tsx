import { PencilSquare, Plus, Trash } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  IconButton,
  Input,
  Label,
  Select,
  Switch,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMemo, useState } from "react"
import {
  type CjCategoryRule,
  useCjCategoryRules,
  useDeleteCjCategoryRule,
  useSaveCjCategoryRule,
  useStoreCategories,
} from "../../../hooks/api/cj-pricing"
import { categoryPath, formatEur, parseAmount, type CategoryRuleOverride, type PricingSettings } from "../../../lib/cj-pricing"

const GLOBAL = "global"
const text = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","))

type Form = { id?: string; category_id: string; multiplier: string; min_margin_eur: string; ending: string; b2b: string; active: boolean }

const emptyForm: Form = { category_id: "", multiplier: "", min_margin_eur: "", ending: GLOBAL, b2b: "", active: true }

const toForm = (r: CjCategoryRule): Form => ({
  id: r.id,
  category_id: r.category_id,
  multiplier: text(r.settings.multiplier),
  min_margin_eur: text(r.settings.min_margin_eur),
  ending: r.settings.ending === null || r.settings.ending === undefined ? GLOBAL : String(r.settings.ending),
  b2b: text(r.settings.b2b_discount_percent),
  active: r.active,
})

const toOverride = (f: Form): CategoryRuleOverride => ({
  multiplier: parseAmount(f.multiplier),
  min_margin_eur: parseAmount(f.min_margin_eur),
  ending: f.ending === GLOBAL ? null : (Number(f.ending) as 0.99 | 0.9 | 0),
  b2b_discount_percent: parseAmount(f.b2b),
})

/** Riassunto leggibile della sovrascrittura ("×3 · margine 6 € · B2B 10%"). */
const summary = (o: CategoryRuleOverride) =>
  [
    o.multiplier != null ? `×${text(o.multiplier)}` : null,
    o.min_margin_eur != null ? `margine ${formatEur(o.min_margin_eur)}` : null,
    o.ending != null ? (o.ending === 0 ? "euro tondo" : `finale ,${o.ending === 0.9 ? "90" : "99"}`) : null,
    o.b2b_discount_percent != null ? `B2B −${text(o.b2b_discount_percent)}%` : null,
  ]
    .filter(Boolean)
    .join(" · ") || "come la regola globale"

/**
 * Regole per categoria: valgono per la categoria e le sue sottocategorie (salvo
 * regole più vicine). I campi vuoti usano la regola globale.
 */
export const CategoryRulesSection = ({ global }: { global: PricingSettings }) => {
  const rules = useCjCategoryRules()
  const categories = useStoreCategories()
  const save = useSaveCjCategoryRule()
  const remove = useDeleteCjCategoryRule()
  const prompt = usePrompt()
  const [form, setForm] = useState<Form | null>(null)

  const list = rules.data?.category_rules ?? []
  const cats = categories.data ?? []
  const options = useMemo(
    () =>
      cats
        .map((c) => ({ id: c.id, label: categoryPath(c.id, cats) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [cats]
  )
  const taken = new Set(list.map((r) => r.category_id))

  const invalid =
    !!form &&
    (!form.category_id ||
      [form.multiplier, form.min_margin_eur, form.b2b].some((v) => v.trim() !== "" && parseAmount(v) === null) ||
      (form.multiplier.trim() !== "" && !((parseAmount(form.multiplier) ?? 0) > 0)) ||
      (parseAmount(form.b2b) ?? 0) > 90)

  const onSubmit = () => {
    if (!form || invalid) return
    save.mutate(
      { id: form.id, category_id: form.category_id, settings: toOverride(form), active: form.active },
      {
        onSuccess: () => {
          toast.success(form.id ? "Regola aggiornata" : "Regola creata", {
            description: "I prezzi cambiano quando usi “Applica regola”.",
          })
          setForm(null)
        },
        onError: (e) => toast.error(e.message),
      }
    )
  }

  const onDelete = async (r: CjCategoryRule) => {
    const ok = await prompt({
      title: "Eliminare la regola?",
      description: `La categoria “${categoryPath(r.category_id, cats)}” tornerà alla regola globale (o a quella di una categoria padre). I prezzi attuali restano finché non applichi la regola.`,
      confirmText: "Elimina",
      cancelText: "Annulla",
    })
    if (ok) remove.mutate(r.id, { onSuccess: () => toast.success("Regola eliminata"), onError: (e) => toast.error(e.message) })
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => (f ? { ...f, [key]: value } : f))

  return (
    <Container className="flex flex-col gap-y-3 px-4 py-4 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Regole per categoria</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Ordine: prezzo manuale › regola della categoria (o della categoria padre più vicina) › regola globale. Con più
            categorie vince la più specifica; a parità, quella con il margine minimo più alto.
          </Text>
        </div>
        <Button size="small" variant="secondary" className="shrink-0" onClick={() => setForm({ ...emptyForm })}>
          <Plus /> Nuova regola
        </Button>
      </div>

      {list.length ? (
        <div className="flex flex-col divide-y divide-ui-border-base rounded-md border border-ui-border-base">
          {list.map((r) => (
            <div key={r.id} className="flex items-center gap-x-3 px-3 py-2">
              <div className="flex min-w-0 flex-1 flex-col">
                <Text size="small" weight="plus" className="truncate">
                  {cats.length ? categoryPath(r.category_id, cats) : r.category?.name ?? r.category_id}
                </Text>
                <Text size="xsmall" className="text-ui-fg-subtle">
                  {summary(r.settings)}
                </Text>
              </div>
              {!r.active && <Badge size="2xsmall" color="grey">Disattiva</Badge>}
              <IconButton size="small" variant="transparent" aria-label="Modifica" onClick={() => setForm(toForm(r))}>
                <PencilSquare />
              </IconButton>
              <IconButton size="small" variant="transparent" aria-label="Elimina" onClick={() => onDelete(r)}>
                <Trash />
              </IconButton>
            </div>
          ))}
        </div>
      ) : (
        <Text size="small" className="text-ui-fg-muted">
          {rules.isLoading ? "Caricamento…" : "Nessuna regola: tutti i prodotti usano la regola globale."}
        </Text>
      )}

      <Drawer open={!!form} onOpenChange={(open) => !open && setForm(null)}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>{form?.id ? "Modifica regola" : "Nuova regola per categoria"}</Drawer.Title>
          </Drawer.Header>
          {form && (
            <Drawer.Body className="flex flex-col gap-y-4 overflow-y-auto">
              <div className="flex flex-col gap-y-1">
                <Label size="small" weight="plus">
                  Categoria
                </Label>
                <Select value={form.category_id} onValueChange={(v) => set("category_id", v)}>
                  <Select.Trigger>
                    <Select.Value placeholder="Scegli una categoria" />
                  </Select.Trigger>
                  <Select.Content>
                    {options.map((o) => (
                      <Select.Item key={o.id} value={o.id} disabled={taken.has(o.id) && o.id !== list.find((r) => r.id === form.id)?.category_id}>
                        {o.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
                <Text size="xsmall" className="text-ui-fg-muted">
                  Vale anche per le sottocategorie che non hanno una regola propria.
                </Text>
              </div>
              <Text size="small" className="text-ui-fg-subtle">
                Lascia vuoto un campo per usare il valore globale.
              </Text>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-y-1">
                  <Label htmlFor="r-mult" size="small" weight="plus">
                    Moltiplicatore
                  </Label>
                  <Input id="r-mult" inputMode="decimal" placeholder="fasce globali" value={form.multiplier} onChange={(e) => set("multiplier", e.target.value)} />
                </div>
                <div className="flex flex-col gap-y-1">
                  <Label htmlFor="r-margin" size="small" weight="plus">
                    Margine minimo (€)
                  </Label>
                  <Input
                    id="r-margin"
                    inputMode="decimal"
                    placeholder={text(global.min_margin_eur)}
                    value={form.min_margin_eur}
                    onChange={(e) => set("min_margin_eur", e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-y-1">
                  <Label size="small" weight="plus">
                    Finale del prezzo
                  </Label>
                  <Select value={form.ending} onValueChange={(v) => set("ending", v)}>
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value={GLOBAL}>Come la regola globale</Select.Item>
                      <Select.Item value="0.99">,99</Select.Item>
                      <Select.Item value="0.9">,90</Select.Item>
                      <Select.Item value="0">Euro tondo</Select.Item>
                    </Select.Content>
                  </Select>
                </div>
                <div className="flex flex-col gap-y-1">
                  <Label htmlFor="r-b2b" size="small" weight="plus">
                    Sconto B2B (%)
                  </Label>
                  <Input id="r-b2b" inputMode="decimal" placeholder={text(global.b2b_discount_percent)} value={form.b2b} onChange={(e) => set("b2b", e.target.value)} />
                </div>
              </div>
              <div className="flex items-center gap-x-2">
                <Switch id="r-active" checked={form.active} onCheckedChange={(v) => set("active", v)} />
                <Label htmlFor="r-active" size="small">
                  Regola attiva
                </Label>
              </div>
            </Drawer.Body>
          )}
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button size="small" variant="secondary">
                Annulla
              </Button>
            </Drawer.Close>
            <Button size="small" disabled={invalid} isLoading={save.isPending} onClick={onSubmit}>
              Salva
            </Button>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}
