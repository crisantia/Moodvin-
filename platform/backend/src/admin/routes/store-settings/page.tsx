import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CogSixTooth } from "@medusajs/icons"
import { Button, Container, Heading, Label, Switch, Text, toast, Toaster } from "@medusajs/ui"
import { useEffect, useMemo, useState } from "react"
import { type StoreFlags, useStoreSettings, useUpdateStoreSettings } from "../../hooks/api/store-settings"

/** Testi degli interruttori, nell'ordine in cui compaiono. */
const FLAGS: { key: keyof StoreFlags; label: string; description: string }[] = [
  {
    key: "offer_badges",
    label: "Etichette offerta",
    description:
      "Mostra \"3x2\", \"-20%\" e \"Da 3 pz: -20%\" sulle schede prodotto e accanto al prezzo nella pagina prodotto (promozioni automatiche e prezzi per quantità).",
  },
  {
    key: "cart_drawer_promo_code",
    label: "Codice sconto nel carrello a scomparsa",
    description:
      "Aggiunge il campo \"codice sconto\" anche nel carrello laterale. Nella pagina carrello e nel checkout c'è sempre.",
  },
  {
    key: "bundles_enabled",
    label: "Bundle \"Spesso comprati insieme\"",
    description: "Interruttore generale dei bundle: se spento non se ne mostra nessuno, anche se attivi singolarmente.",
  },
  {
    key: "margin_protection",
    label: "Protezione margini (CJdropshipping)",
    description:
      "Blocca gli sconti che porterebbero un prodotto CJ sotto il costo totale più il margine minimo. Non visibile ai clienti.",
  },
]

const StoreSettingsPage = () => {
  const { data, isLoading, isError } = useStoreSettings()
  const update = useUpdateStoreSettings()
  const [draft, setDraft] = useState<StoreFlags | null>(null)

  // Bozza locale: si parte dai valori salvati e si torna a quelli dopo il salvataggio.
  useEffect(() => {
    if (data?.flags) setDraft(data.flags)
  }, [data?.flags])

  const changed = useMemo(
    () => (draft && data?.flags ? FLAGS.filter((f) => draft[f.key] !== data.flags[f.key]).map((f) => f.key) : []),
    [draft, data?.flags]
  )

  const save = () => {
    if (!draft || !changed.length) return
    const patch = Object.fromEntries(changed.map((key) => [key, draft[key]])) as Partial<StoreFlags>
    update.mutate(patch, {
      onSuccess: () => toast.success("Impostazioni salvate", { description: "Il negozio si aggiorna entro pochi secondi." }),
      onError: (error) => toast.error("Salvataggio non riuscito", { description: error.message }),
    })
  }

  return (
    <Container className="divide-y p-0">
      <Toaster />
      <div className="flex flex-col gap-1 px-4 py-4 sm:px-6">
        <Heading level="h1">Impostazioni negozio</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Funzioni del negozio che si possono accendere e spegnere senza toccare il codice.
        </Text>
      </div>

      {isLoading || !draft ? (
        <div className="px-4 py-6 sm:px-6">
          <Text size="small" className="text-ui-fg-subtle">
            {isError ? "Impossibile caricare le impostazioni." : "Caricamento…"}
          </Text>
        </div>
      ) : (
        <ul className="divide-y">
          {FLAGS.map((flag) => {
            const id = `store-flag-${flag.key}`
            return (
              <li key={flag.key} className="flex items-start justify-between gap-4 px-4 py-4 sm:px-6">
                <div className="flex min-w-0 flex-col gap-1">
                  <Label htmlFor={id} weight="plus">
                    {flag.label}
                  </Label>
                  <Text size="small" className="text-ui-fg-subtle" id={`${id}-description`}>
                    {flag.description}
                  </Text>
                </div>
                <Switch
                  id={id}
                  className="mt-0.5 shrink-0"
                  aria-describedby={`${id}-description`}
                  checked={draft[flag.key]}
                  onCheckedChange={(checked) => setDraft({ ...draft, [flag.key]: checked })}
                />
              </li>
            )
          })}
        </ul>
      )}

      <div className="px-4 py-4 sm:px-6">
        <Text size="small" className="text-ui-fg-subtle">
          L'avviso &laquo;Prezzo più basso negli ultimi 30 giorni&raquo; sui prodotti scontati resta sempre attivo:
          è obbligatorio per legge (direttiva Omnibus, art. 17-bis Codice del consumo) e non si può spegnere.
        </Text>
      </div>

      <div className="flex flex-col-reverse gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
        {changed.length > 0 && (
          <Button variant="secondary" size="small" onClick={() => data && setDraft(data.flags)} disabled={update.isPending}>
            Annulla
          </Button>
        )}
        <Button size="small" onClick={save} isLoading={update.isPending} disabled={!changed.length}>
          Salva
        </Button>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Impostazioni negozio",
  icon: CogSixTooth,
})

export default StoreSettingsPage
