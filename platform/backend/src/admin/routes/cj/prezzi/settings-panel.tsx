import { Plus, Trash } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Input, Label, Select, Switch, Text, toast } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { useSaveCjPricingSettings } from "../../../hooks/api/cj-pricing"
import { normalizePricingSettings, parseAmount, type PricingSettings } from "../../../lib/cj-pricing"

/** Bozza modificabile: testi nei campi (accettano "2,5"), convertiti al salvataggio. */
type Draft = {
  tiers: { max: string; multiplier: string }[]
  min_margin_eur: string
  ending: string
  usd_to_eur: string
  vat_percent: string
  payment_fee_percent: string
  payment_fee_fixed_eur: string
  include_shipping_in_price: boolean
  b2b_discount_percent: string
}

const text = (n: number) => String(n).replace(".", ",")

export const toDraft = (s: PricingSettings): Draft => ({
  tiers: s.tiers.map((t) => ({ max: t.max_cost_eur === null ? "" : text(t.max_cost_eur), multiplier: text(t.multiplier) })),
  min_margin_eur: text(s.min_margin_eur),
  ending: String(s.ending),
  usd_to_eur: text(s.usd_to_eur),
  vat_percent: text(Math.round(s.vat_rate * 10000) / 100),
  payment_fee_percent: text(s.payment_fee_percent),
  payment_fee_fixed_eur: text(s.payment_fee_fixed_eur),
  include_shipping_in_price: s.include_shipping_in_price,
  b2b_discount_percent: text(s.b2b_discount_percent),
})

export const fromDraft = (d: Draft, base: PricingSettings): PricingSettings => {
  const vat = parseAmount(d.vat_percent)
  return normalizePricingSettings(
    {
      tiers: d.tiers
        .map((t) => ({ max_cost_eur: parseAmount(t.max), multiplier: parseAmount(t.multiplier) ?? 0 }))
        .filter((t) => t.multiplier > 0),
      min_margin_eur: parseAmount(d.min_margin_eur) ?? undefined,
      ending: Number(d.ending) as PricingSettings["ending"],
      usd_to_eur: parseAmount(d.usd_to_eur) ?? undefined,
      vat_rate: vat === null ? undefined : vat / 100,
      payment_fee_percent: parseAmount(d.payment_fee_percent) ?? undefined,
      payment_fee_fixed_eur: parseAmount(d.payment_fee_fixed_eur) ?? undefined,
      include_shipping_in_price: d.include_shipping_in_price,
      b2b_discount_percent: parseAmount(d.b2b_discount_percent) ?? undefined,
    },
    base
  )
}

const Field = ({ id, label, hint, value, onChange }: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void }) => (
  <div className="flex flex-col gap-y-1">
    <Label htmlFor={id} size="small" weight="plus">
      {label}
    </Label>
    <Input id={id} size="small" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    {hint && (
      <Text size="xsmall" className="text-ui-fg-muted">
        {hint}
      </Text>
    )}
  </div>
)

/**
 * Regole di prezzo modificabili. Ogni modifica aggiorna subito l'anteprima dei
 * margini nella tabella (onPreview); "Salva regole" le rende effettive per le
 * prossime importazioni e per "Applica regola".
 */
export const PricingSettingsPanel = ({
  settings,
  onPreview,
}: {
  settings: PricingSettings
  onPreview: (s: PricingSettings, dirty: boolean) => void
}) => {
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings))
  const save = useSaveCjPricingSettings()

  useEffect(() => setDraft(toDraft(settings)), [settings])

  const preview = fromDraft(draft, settings)
  const dirty = JSON.stringify(preview) !== JSON.stringify(settings)
  useEffect(() => onPreview(preview, dirty), [JSON.stringify(preview), dirty]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const setTier = (i: number, key: "max" | "multiplier", value: string) =>
    setDraft((d) => ({ ...d, tiers: d.tiers.map((t, j) => (j === i ? { ...t, [key]: value } : t)) }))

  const onSave = () =>
    save.mutate(preview, {
      onSuccess: () => toast.success("Regole di prezzo salvate"),
      onError: (e) => toast.error(e.message),
    })

  return (
    <Container className="flex flex-col gap-y-4 px-4 py-4 sm:px-6">
      <div className="flex flex-col gap-y-1">
        <Heading level="h2">Regole di prezzo</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Prezzo suggerito = costo totale × moltiplicatore della fascia, mai sotto il margine minimo (al netto di IVA e
          commissioni). Valgono per le nuove importazioni e per “Applica regola”.
        </Text>
      </div>

      <div className="flex flex-col gap-y-2">
        <Text size="small" weight="plus">
          Fasce di costo
        </Text>
        <Text size="xsmall" className="text-ui-fg-muted">
          Lascia vuoto il limite dell'ultima fascia: vale per tutti i costi più alti.
        </Text>
        {draft.tiers.map((t, i) => (
          <div key={i} className="flex items-end gap-x-2">
            <div className="flex-1">
              <Label size="xsmall" className="text-ui-fg-subtle">
                Costo fino a (€)
              </Label>
              <Input size="small" inputMode="decimal" value={t.max} placeholder="oltre" onChange={(e) => setTier(i, "max", e.target.value)} />
            </div>
            <div className="w-24 sm:w-32">
              <Label size="xsmall" className="text-ui-fg-subtle">
                Moltiplicatore
              </Label>
              <Input size="small" inputMode="decimal" value={t.multiplier} onChange={(e) => setTier(i, "multiplier", e.target.value)} />
            </div>
            <IconButton
              size="small"
              variant="transparent"
              aria-label="Rimuovi fascia"
              disabled={draft.tiers.length <= 1}
              onClick={() => set("tiers", draft.tiers.filter((_, j) => j !== i))}
            >
              <Trash />
            </IconButton>
          </div>
        ))}
        <div>
          <Button size="small" variant="transparent" onClick={() => set("tiers", [...draft.tiers, { max: "", multiplier: "2" }])}>
            <Plus /> Aggiungi fascia
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field id="min-margin" label="Margine minimo (€)" hint="Per pezzo, al netto di IVA e commissioni" value={draft.min_margin_eur} onChange={(v) => set("min_margin_eur", v)} />
        <div className="flex flex-col gap-y-1">
          <Label size="small" weight="plus">
            Finale del prezzo
          </Label>
          <Select size="small" value={draft.ending} onValueChange={(v) => set("ending", v)}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="0.99">,99 (19,99 €)</Select.Item>
              <Select.Item value="0.9">,90 (19,90 €)</Select.Item>
              <Select.Item value="0">Euro tondo (20 €)</Select.Item>
            </Select.Content>
          </Select>
        </div>
        <Field id="fx" label="Cambio 1 USD = € " value={draft.usd_to_eur} onChange={(v) => set("usd_to_eur", v)} />
        <Field id="vat" label="IVA (%)" hint="I prezzi del negozio sono IVA inclusa" value={draft.vat_percent} onChange={(v) => set("vat_percent", v)} />
        <Field id="fee-pct" label="Commissione pagamento (%)" value={draft.payment_fee_percent} onChange={(v) => set("payment_fee_percent", v)} />
        <Field id="fee-fixed" label="Commissione fissa (€)" value={draft.payment_fee_fixed_eur} onChange={(v) => set("payment_fee_fixed_eur", v)} />
        <Field
          id="b2b"
          label="Sconto B2B (%)"
          hint="Prezzo aziende = prezzo B2C − sconto, mai sotto il margine minimo. 0 = stesso prezzo."
          value={draft.b2b_discount_percent}
          onChange={(v) => set("b2b_discount_percent", v)}
        />
      </div>

      <div className="flex items-start gap-x-3">
        <Switch
          id="include-shipping"
          checked={draft.include_shipping_in_price}
          onCheckedChange={(v) => set("include_shipping_in_price", v)}
        />
        <div className="flex flex-col">
          <Label htmlFor="include-shipping" size="small" weight="plus">
            Prezzo con spedizione inclusa
          </Label>
          <Text size="xsmall" className="text-ui-fg-muted">
            Il prezzo copre la spedizione CJ verso l'Italia (“spedizione gratuita”): la stima si somma al costo.
          </Text>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        {dirty && (
          <Text size="small" className="text-ui-fg-subtle sm:mr-auto">
            Modifiche non salvate: i margini sotto sono un'anteprima.
          </Text>
        )}
        <Button size="small" variant="secondary" disabled={!dirty} onClick={() => setDraft(toDraft(settings))}>
          Annulla
        </Button>
        <Button size="small" disabled={!dirty} isLoading={save.isPending} onClick={onSave}>
          Salva regole
        </Button>
      </div>
    </Container>
  )
}
