import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Alert,
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Switch,
  Text,
  toast,
  Toaster,
  usePrompt,
} from "@medusajs/ui"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import {
  type CjConnectionResult,
  type CjSettingKey,
  type CjSettingSource,
  type CjSettingsUpdateBody,
  type CjSettingsView,
  useCjSettings,
  useTestCjConnection,
  useUpdateCjSettings,
} from "../../../hooks/api/cj-settings"

/**
 * "Impostazioni CJ": chiave API, sandbox, pagamento automatico, corriere,
 * magazzino e richieste al secondo. Valgono subito, senza riavviare il server.
 * Pensata prima per il telefono: una scheda per gruppo, campi uno sotto l'altro.
 */

type Draft = {
  sandbox: boolean
  auto_pay: boolean
  logistic_name: string
  from_country: string
  qps: string
}

type EditableKey = keyof Draft

const QPS_MAX = 10

const toDraft = (s: CjSettingsView): Draft => ({
  sandbox: s.sandbox.value,
  auto_pay: s.auto_pay.value,
  logistic_name: s.logistic_name.value ?? "",
  from_country: s.from_country.value,
  qps: String(s.qps.value),
})

/** Errori di validazione (gli stessi controlli del server, per rispondere subito). */
const validate = (d: Draft): Partial<Record<EditableKey, string>> => {
  const errors: Partial<Record<EditableKey, string>> = {}
  if (!/^[A-Za-z]{2}$/.test(d.from_country.trim())) errors.from_country = "Codice ISO di 2 lettere (es. CN, DE, US)"
  const qps = Number(d.qps)
  if (!Number.isInteger(qps) || qps < 1 || qps > QPS_MAX) errors.qps = `Numero intero da 1 a ${QPS_MAX}`
  if (d.logistic_name.trim().length > 100) errors.logistic_name = "Massimo 100 caratteri"
  return errors
}

const validateApiKey = (key: string): string | null => {
  const k = key.trim()
  if (k.length < 8) return "Chiave troppo corta"
  if (/\s/.test(k)) return "La chiave non può contenere spazi"
  if (k.length > 200) return "Chiave troppo lunga"
  return null
}

/** Valore da inviare per un campo modificato. */
const bodyValue = (key: EditableKey, d: Draft): CjSettingsUpdateBody[EditableKey] => {
  switch (key) {
    case "qps":
      return Number(d.qps)
    case "from_country":
      return d.from_country.trim().toUpperCase()
    case "logistic_name":
      return d.logistic_name.trim() || null
    default:
      return d[key]
  }
}

const sameValue = (key: EditableKey, d: Draft, saved: Draft): boolean =>
  key === "from_country"
    ? d.from_country.trim().toUpperCase() === saved.from_country
    : key === "logistic_name"
      ? d.logistic_name.trim() === saved.logistic_name
      : d[key] === saved[key]

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : null

/** Da dove viene il valore: Admin, .env, predefinito del codice o non impostato. */
const SourceBadge = ({ source }: { source: CjSettingSource | "none" }) => {
  if (source === "admin") return <Badge size="2xsmall" color="blue">Admin</Badge>
  if (source === "env") return <Badge size="2xsmall" color="grey">.env</Badge>
  if (source === "none") return <Badge size="2xsmall" color="red">Non impostata</Badge>
  return <Badge size="2xsmall" color="grey">Predefinito</Badge>
}

/** Una riga della scheda: titolo con fonte, descrizione, controllo e "Ripristina". */
const Field = ({
  id,
  label,
  description,
  source,
  updatedAt,
  warning,
  error,
  onReset,
  children,
}: {
  id: string
  label: string
  description: ReactNode
  source: CjSettingSource | "none"
  updatedAt?: string | null
  warning?: string
  error?: string
  onReset?: () => void
  children: ReactNode
}) => (
  <div className="flex flex-col gap-y-2 px-4 py-4 sm:px-6">
    <div className="flex flex-wrap items-center gap-2">
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
      <SourceBadge source={source} />
    </div>
    <Text size="small" className="text-ui-fg-subtle">
      {description}
    </Text>
    {children}
    {error && (
      <Text size="xsmall" className="text-ui-fg-error">
        {error}
      </Text>
    )}
    {warning && (
      <Text size="xsmall" className="text-ui-fg-error">
        {warning}
      </Text>
    )}
    {(updatedAt || onReset) && (
      <div className="flex flex-wrap items-center justify-between gap-2">
        {updatedAt ? (
          <Text size="xsmall" className="text-ui-fg-muted">
            Salvato nell'Admin il {formatDate(updatedAt)}
          </Text>
        ) : (
          <span />
        )}
        {onReset && (
          <button type="button" className="text-ui-fg-interactive txt-compact-xsmall" onClick={onReset}>
            Ripristina valore del .env
          </button>
        )}
      </div>
    )}
  </div>
)

const ConnectionResult = ({ result, error }: { result: CjConnectionResult | null; error: string | null }) => {
  if (error) {
    return (
      <Alert variant="error" className="text-pretty">
        {error}
      </Alert>
    )
  }
  if (!result) return null
  return (
    <Alert variant="success" className="text-pretty">
      Connessione riuscita: CJ ha accettato la chiave
      {result.token.renewed ? " ed emesso un token nuovo" : " (token ancora valido, riusato)"}.
      {result.token.expires_at ? ` Il token scade il ${formatDate(result.token.expires_at)}.` : ""}
      {result.sandbox ? " Modalità prova attiva." : " Modalità reale: gli ordini sono veri."}
    </Alert>
  )
}

const CjSettingsPage = () => {
  const { data, isLoading, isError, error: loadError } = useCjSettings()
  const update = useUpdateCjSettings()
  const testConnection = useTestCjConnection()
  const prompt = usePrompt()

  const [draft, setDraft] = useState<Draft | null>(null)
  const [replacingKey, setReplacingKey] = useState(false)
  const [newKey, setNewKey] = useState("")
  const [connection, setConnection] = useState<{ result: CjConnectionResult | null; error: string | null }>({
    result: null,
    error: null,
  })

  const settings = data?.settings
  const saved = useMemo(() => (settings ? toDraft(settings) : null), [settings])

  // Bozza locale: si parte dai valori salvati e si torna a quelli dopo ogni salvataggio.
  useEffect(() => {
    if (saved) setDraft(saved)
  }, [saved])

  const errors = useMemo(() => (draft ? validate(draft) : {}), [draft])
  const changed = useMemo(
    () =>
      draft && saved
        ? (Object.keys(draft) as EditableKey[]).filter((key) => !sameValue(key, draft, saved))
        : [],
    [draft, saved]
  )
  const hasErrors = changed.some((key) => errors[key])
  const keyError = replacingKey && newKey ? validateApiKey(newKey) : null

  if (isLoading || !settings || !draft || !data) {
    return (
      <Container className="px-4 py-6 sm:px-6">
        <Text size="small" className="text-ui-fg-subtle">
          {isError ? `Impossibile caricare le impostazioni: ${loadError?.message ?? "errore"}` : "Caricamento…"}
        </Text>
      </Container>
    )
  }

  const set = <K extends EditableKey>(key: K, value: Draft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d))

  const save = (body: CjSettingsUpdateBody, success: string, after?: () => void) =>
    update.mutate(body, {
      onSuccess: () => {
        toast.success(success, { description: "Valgono subito, senza riavviare il server." })
        setConnection({ result: null, error: null })
        after?.()
      },
      onError: (e) => toast.error("Salvataggio non riuscito", { description: e.message }),
    })

  const onSave = () => {
    if (!changed.length || hasErrors) return
    const body = Object.fromEntries(changed.map((key) => [key, bodyValue(key, draft)])) as CjSettingsUpdateBody
    save(body, "Impostazioni CJ salvate")
  }

  const onSaveKey = () => {
    const err = validateApiKey(newKey)
    if (err) return toast.error(err)
    save({ api_key: newKey.trim() }, "Chiave API salvata", () => {
      setReplacingKey(false)
      setNewKey("")
    })
  }

  const onReset = async (key: CjSettingKey, label: string) => {
    const ok = await prompt({
      title: `Ripristinare "${label}"?`,
      description:
        "Il valore salvato nell'Admin viene cancellato: si torna a quello del .env del server (o al predefinito se manca).",
      confirmText: "Ripristina",
      cancelText: "Annulla",
    })
    if (ok) save({ reset: [key] }, `"${label}" ripristinato`)
  }

  /** Accendere il pagamento automatico chiede sempre conferma: CJ scala soldi veri dal saldo. */
  const onAutoPay = async (value: boolean) => {
    if (value) {
      const ok = await prompt({
        title: "Attivare il pagamento automatico?",
        description:
          "Ogni ordine inviato a CJ verrà pagato subito scalando il saldo del tuo account CJ: sono soldi veri" +
          (draft.sandbox ? " appena la modalità prova viene spenta." : ", e la modalità prova è spenta.") +
          " Un ordine pagato non si annulla dall'Admin. Diventa effettivo quando premi “Salva modifiche”.",
        confirmText: "Sì, attiva",
        cancelText: "Annulla",
        variant: "danger",
      })
      if (!ok) return
    }
    set("auto_pay", value)
  }

  /** Spegnere la modalità prova chiede conferma: da quel momento gli ordini CJ sono reali. */
  const onSandbox = async (value: boolean) => {
    if (!value) {
      const ok = await prompt({
        title: "Passare agli ordini reali?",
        description:
          "Senza modalità prova ogni ordine del negozio con prodotti CJ diventa un ordine vero su CJ" +
          (draft.auto_pay ? ", pagato in automatico dal saldo." : " (da pagare su CJ, il pagamento automatico è spento).") +
          " Diventa effettivo quando premi “Salva modifiche”.",
        confirmText: "Passa agli ordini reali",
        cancelText: "Annulla",
        variant: "danger",
      })
      if (!ok) return
    }
    set("sandbox", value)
  }

  const onTest = () => {
    setConnection({ result: null, error: null })
    testConnection.mutate(undefined, {
      onSuccess: (result) => setConnection({ result, error: null }),
      onError: (e) => setConnection({ result: null, error: e.message }),
    })
  }

  const apiKey = settings.api_key
  const resetFor = (key: EditableKey, label: string) =>
    settings[key].source === "admin" ? () => onReset(key, label) : undefined

  return (
    <div className="flex flex-col gap-y-3 pb-24 md:pb-0">
      <Toaster />
      <Container className="flex flex-col gap-y-1 px-4 py-4 sm:px-6">
        <Heading level="h1">Impostazioni CJ</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Collegamento a CJdropshipping. I valori salvati qui hanno la precedenza sul .env del server e valgono subito
          (sugli altri server entro {data.propagation_seconds} secondi).{" "}
          <Link to="/cj" className="text-ui-fg-interactive">
            Torna a CJdropshipping
          </Link>
        </Text>
      </Container>

      {!draft.sandbox && (
        <Alert variant="error" className="text-pretty">
          <strong>Ordini reali.</strong> La modalità prova è spenta: gli ordini dei clienti con prodotti CJ diventano
          ordini veri su CJ
          {draft.auto_pay ? " e vengono pagati in automatico dal saldo CJ." : ", da pagare a mano su CJ."}
        </Alert>
      )}
      {!data.encryption_available && (
        <Alert variant="warning" className="text-pretty">
          Sul server manca SETTINGS_ENCRYPTION_KEY: la chiave API non si può salvare dall'Admin (resta quella del .env).
          Le altre impostazioni funzionano.
        </Alert>
      )}

      {/* Chiave API */}
      <Container className="divide-y p-0">
        <div className="px-4 py-4 sm:px-6">
          <Heading level="h2">Chiave API</Heading>
        </div>
        <Field
          id="cj-api-key"
          label="Chiave API CJ"
          description="Dalla dashboard CJ: API → Generate API Key. Non viene mai mostrata per intero."
          source={apiKey.source}
          updatedAt={apiKey.source === "admin" ? apiKey.updated_at : null}
          warning={apiKey.warning}
          onReset={apiKey.source === "admin" ? () => onReset("api_key", "Chiave API") : undefined}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <code
              id="cj-api-key"
              className="rounded-md bg-ui-bg-subtle px-3 py-2 font-mono text-ui-fg-base txt-compact-small"
            >
              {apiKey.set ? `••••••••${apiKey.last4}` : "Nessuna chiave"}
            </code>
            {!replacingKey && (
              <Button
                size="small"
                variant="secondary"
                disabled={!data.encryption_available}
                onClick={() => setReplacingKey(true)}
              >
                {apiKey.set ? "Sostituisci chiave" : "Inserisci chiave"}
              </Button>
            )}
          </div>
          {replacingKey && (
            <div className="flex flex-col gap-2">
              <Input
                size="small"
                type="password"
                autoComplete="off"
                aria-label="Nuova chiave API"
                placeholder="Incolla la nuova chiave"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
              />
              {keyError && (
                <Text size="xsmall" className="text-ui-fg-error">
                  {keyError}
                </Text>
              )}
              <Text size="xsmall" className="text-ui-fg-muted">
                Viene salvata cifrata. Con una chiave nuova CJ emette un token nuovo alla prima chiamata.
              </Text>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  size="small"
                  className="w-full sm:w-auto"
                  disabled={!newKey.trim() || !!keyError}
                  isLoading={update.isPending}
                  onClick={onSaveKey}
                >
                  Salva chiave
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  className="w-full sm:w-auto"
                  onClick={() => {
                    setReplacingKey(false)
                    setNewKey("")
                  }}
                >
                  Annulla
                </Button>
              </div>
            </div>
          )}
        </Field>
        <div className="flex flex-col gap-y-3 px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Text size="small" className="text-ui-fg-subtle">
              Verifica la chiave salvata chiedendo a CJ il token di accesso. Non consuma punti e non crea ordini.
            </Text>
            <Button
              size="small"
              variant="secondary"
              className="w-full shrink-0 sm:w-auto"
              disabled={!apiKey.set}
              isLoading={testConnection.isPending}
              onClick={onTest}
            >
              Prova connessione
            </Button>
          </div>
          <ConnectionResult result={connection.result} error={connection.error} />
        </div>
      </Container>

      {/* Ordini */}
      <Container className="divide-y p-0">
        <div className="px-4 py-4 sm:px-6">
          <Heading level="h2">Ordini</Heading>
        </div>
        <Field
          id="cj-sandbox"
          label="Modalità prova (sandbox)"
          description="Acceso: CJ simula pagamento e spedizione, nessun acquisto vero. Spegnilo solo quando il negozio vende davvero."
          source={settings.sandbox.source}
          updatedAt={settings.sandbox.updated_at}
          warning={settings.sandbox.warning}
          onReset={resetFor("sandbox", "Modalità prova")}
        >
          <div className="flex items-center gap-x-2">
            <Switch id="cj-sandbox" checked={draft.sandbox} onCheckedChange={onSandbox} />
            <Text size="small">{draft.sandbox ? "Ordini di prova" : "Ordini reali"}</Text>
          </div>
        </Field>
        <Field
          id="cj-auto-pay"
          label="Pagamento automatico"
          description="Acceso: CJ paga ogni ordine scalando il saldo del tuo account. Spento: l'ordine viene creato su CJ e lo paghi tu dalla dashboard CJ."
          source={settings.auto_pay.source}
          updatedAt={settings.auto_pay.updated_at}
          warning={settings.auto_pay.warning}
          onReset={resetFor("auto_pay", "Pagamento automatico")}
        >
          <div className="flex items-center gap-x-2">
            <Switch id="cj-auto-pay" checked={draft.auto_pay} onCheckedChange={onAutoPay} />
            <Text size="small">{draft.auto_pay ? "Pagamento dal saldo CJ" : "Pagamento manuale su CJ"}</Text>
          </div>
        </Field>
      </Container>

      {/* Spedizione e limiti */}
      <Container className="divide-y p-0">
        <div className="px-4 py-4 sm:px-6">
          <Heading level="h2">Spedizione e limiti</Heading>
        </div>
        <Field
          id="cj-logistic"
          label="Corriere preferito"
          description="Nome esatto del corriere CJ (es. CJPacket Ordinary). Vuoto: per ogni ordine si sceglie il più economico."
          source={settings.logistic_name.source}
          updatedAt={settings.logistic_name.updated_at}
          warning={settings.logistic_name.warning}
          error={errors.logistic_name}
          onReset={resetFor("logistic_name", "Corriere preferito")}
        >
          <Input
            id="cj-logistic"
            size="small"
            placeholder="Il più economico"
            value={draft.logistic_name}
            onChange={(e) => set("logistic_name", e.target.value)}
          />
        </Field>
        <Field
          id="cj-from-country"
          label="Magazzino di partenza predefinito"
          description="Paese del magazzino CJ usato quando il prodotto non ne indica uno (codice di 2 lettere: CN, DE, US…)."
          source={settings.from_country.source}
          updatedAt={settings.from_country.updated_at}
          warning={settings.from_country.warning}
          error={errors.from_country}
          onReset={resetFor("from_country", "Magazzino di partenza")}
        >
          <Input
            id="cj-from-country"
            size="small"
            maxLength={2}
            autoCapitalize="characters"
            className="w-24 uppercase"
            value={draft.from_country}
            onChange={(e) => set("from_country", e.target.value.toUpperCase())}
          />
        </Field>
        <Field
          id="cj-qps"
          label="Richieste al secondo"
          description={`Limite del tuo livello CJ (piano gratuito: 1). Da 1 a ${QPS_MAX}: valori più alti del tuo livello fanno rifiutare le chiamate.`}
          source={settings.qps.source}
          updatedAt={settings.qps.updated_at}
          warning={settings.qps.warning}
          error={errors.qps}
          onReset={resetFor("qps", "Richieste al secondo")}
        >
          <Input
            id="cj-qps"
            size="small"
            type="number"
            inputMode="numeric"
            min={1}
            max={QPS_MAX}
            step={1}
            className="w-24"
            value={draft.qps}
            onChange={(e) => set("qps", e.target.value)}
          />
        </Field>
      </Container>

      {/* Telefono: barra fissa in basso; da tablet in su: pulsanti in fondo alla pagina. */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2 border-t bg-ui-bg-base p-3 md:static md:justify-end md:border-0 md:bg-transparent md:p-0">
        <Button
          size="small"
          variant="secondary"
          className="flex-1 md:flex-none"
          disabled={!changed.length || update.isPending}
          onClick={() => setDraft(saved)}
        >
          Annulla modifiche
        </Button>
        <Button
          size="small"
          className="flex-1 md:flex-none"
          disabled={!changed.length || hasErrors}
          isLoading={update.isPending}
          onClick={onSave}
        >
          Salva modifiche{changed.length ? ` (${changed.length})` : ""}
        </Button>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Impostazioni CJ",
})

export default CjSettingsPage
