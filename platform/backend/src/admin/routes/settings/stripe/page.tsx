import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Container,
  Copy,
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
import {
  type StripeConnectionResult,
  type StripeSettingKey,
  type StripeSettingSource,
  type StripeSettingsHistoryEntry,
  type StripeSettingsUpdateBody,
  type StripeSettingsView,
  useStripeSettings,
  useTestStripeConnection,
  useUpdateStripeSettings,
} from "../../../hooks/api/stripe-settings"
import {
  modeMismatch,
  STRIPE_BADGE_LABELS,
  STRIPE_BADGES,
  type StripeBadge,
  stripeKeyMode,
  type StripeMode,
  validatePublishableKey,
  validateSecretKey,
  validateWebhookSecret,
} from "../../../lib/stripe-keys"

/**
 * "Impostazioni → Stripe": chiavi API, webhook, metodi di pagamento e loghi.
 * Valgono subito, senza riavviare il server. Stessa struttura della pagina
 * "Impostazioni CJ", pensata prima per il telefono.
 */

const FIELD_LABELS: Record<StripeSettingKey, string> = {
  secret_key: "Chiave segreta",
  publishable_key: "Chiave pubblicabile",
  webhook_secret: "Segreto del webhook",
  automatic_payment_methods: "Metodi di pagamento automatici",
  payment_badges: "Loghi dei pagamenti",
}

const ACTION_LABELS: Record<StripeSettingsHistoryEntry["action"], string> = {
  set: "salvato",
  reset: "ripristinato al .env",
  restore: "annullato (salvataggio non riuscito)",
}

type Draft = {
  publishable_key: string
  automatic_payment_methods: boolean
  /** null = decide lo storefront (NEXT_PUBLIC_PAYMENT_BADGES o predefiniti). */
  payment_badges: StripeBadge[] | null
}
type DraftKey = keyof Draft

const toDraft = (s: StripeSettingsView): Draft => ({
  publishable_key: s.publishable_key.value ?? "",
  automatic_payment_methods: s.automatic_payment_methods.value,
  payment_badges: s.payment_badges.value as StripeBadge[] | null,
})

const sameBadges = (a: StripeBadge[] | null, b: StripeBadge[] | null) =>
  a === b || (!!a && !!b && a.length === b.length && a.every((x) => b.includes(x)))

const isSame = (key: DraftKey, d: Draft, saved: Draft) =>
  key === "payment_badges"
    ? sameBadges(d.payment_badges, saved.payment_badges)
    : key === "publishable_key"
      ? d.publishable_key.trim() === saved.publishable_key
      : d[key] === saved[key]

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : null

const SourceBadge = ({ source, set = true }: { source: StripeSettingSource; set?: boolean }) => {
  if (!set) return <Badge size="2xsmall" color="red">Non impostata</Badge>
  if (source === "admin") return <Badge size="2xsmall" color="blue">Admin</Badge>
  if (source === "env") return <Badge size="2xsmall" color="grey">.env</Badge>
  return <Badge size="2xsmall" color="grey">Predefinito</Badge>
}

const ModeBadge = ({ mode }: { mode: StripeMode | null }) => {
  if (mode === "live") return <Badge color="red">LIVE · pagamenti reali</Badge>
  if (mode === "test") return <Badge color="orange">TEST</Badge>
  return <Badge color="grey">Non configurato</Badge>
}

const Field = ({
  id,
  label,
  description,
  badge,
  updatedAt,
  warning,
  error,
  onReset,
  children,
}: {
  id: string
  label: string
  description: ReactNode
  badge: ReactNode
  updatedAt?: string | null
  warning?: string
  error?: string | null
  onReset?: () => void
  children: ReactNode
}) => (
  <div className="flex flex-col gap-y-2 px-4 py-4 sm:px-6">
    <div className="flex flex-wrap items-center gap-2">
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
      {badge}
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

const ConnectionResult = ({ result, error }: { result: StripeConnectionResult | null; error: string | null }) => {
  if (error) {
    return (
      <Alert variant="error" className="text-pretty">
        {error}
      </Alert>
    )
  }
  if (!result) return null
  const { account } = result
  return (
    <Alert variant={result.livemode ? "warning" : "success"} className="text-pretty">
      Connessione riuscita{result.key_source === "request" ? " con la chiave inserita (non ancora salvata)" : ""}.{" "}
      {account.id ? (
        <>
          Account <strong>{account.display_name ?? account.id}</strong> ({account.id}
          {account.country ? `, ${account.country}` : ""}).{" "}
          {account.charges_enabled === false
            ? "Stripe non ha ancora abilitato i pagamenti su questo account."
            : "Pagamenti abilitati."}
        </>
      ) : (
        "Chiave con restrizioni: valida, ma senza permesso di leggere i dati dell'account."
      )}{" "}
      {result.livemode ? "Modalità LIVE: incassi reali." : "Modalità TEST: nessun incasso reale."}
    </Alert>
  )
}

/** Chiave segreta o segreto webhook: mai mostrati per intero, si sostituiscono. */
const SecretEditor = ({
  id,
  masked,
  set,
  disabled,
  placeholder,
  validate,
  saving,
  onSave,
  onTest,
  testing,
  hint,
}: {
  id: string
  masked: string | null
  set: boolean
  disabled: boolean
  placeholder: string
  validate: (value: string) => string | null
  saving: boolean
  onSave: (value: string, done: () => void) => void
  onTest?: (value: string) => void
  testing?: boolean
  hint: string
}) => {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState("")
  const error = editing && value ? validate(value) : null
  const close = () => {
    setEditing(false)
    setValue("")
  }
  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <code id={id} className="rounded-md bg-ui-bg-subtle px-3 py-2 font-mono text-ui-fg-base txt-compact-small break-all">
          {set ? masked : "Nessun valore"}
        </code>
        {!editing && (
          <Button size="small" variant="secondary" disabled={disabled} onClick={() => setEditing(true)}>
            {set ? "Sostituisci" : "Inserisci"}
          </Button>
        )}
      </div>
      {editing && (
        <div className="flex flex-col gap-2">
          <Input
            size="small"
            type="password"
            autoComplete="off"
            aria-label={placeholder}
            placeholder={placeholder}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          {error && (
            <Text size="xsmall" className="text-ui-fg-error">
              {error}
            </Text>
          )}
          <Text size="xsmall" className="text-ui-fg-muted">
            {hint}
          </Text>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              size="small"
              className="w-full sm:w-auto"
              disabled={!value.trim() || !!error}
              isLoading={saving}
              onClick={() => onSave(value.trim(), close)}
            >
              Salva
            </Button>
            {onTest && (
              <Button
                size="small"
                variant="secondary"
                className="w-full sm:w-auto"
                disabled={!value.trim() || !!error}
                isLoading={testing}
                onClick={() => onTest(value.trim())}
              >
                Prova prima di salvare
              </Button>
            )}
            <Button size="small" variant="secondary" className="w-full sm:w-auto" onClick={close}>
              Annulla
            </Button>
          </div>
        </div>
      )}
    </>
  )
}

const StripeSettingsPage = () => {
  const { data, isLoading, isError, error: loadError } = useStripeSettings()
  const update = useUpdateStripeSettings()
  const testConnection = useTestStripeConnection()
  const prompt = usePrompt()

  const [draft, setDraft] = useState<Draft | null>(null)
  const [connection, setConnection] = useState<{ result: StripeConnectionResult | null; error: string | null }>({
    result: null,
    error: null,
  })

  const settings = data?.settings
  const saved = useMemo(() => (settings ? toDraft(settings) : null), [settings])
  useEffect(() => {
    if (saved) setDraft(saved)
  }, [saved])

  const changed = useMemo(
    () => (draft && saved ? (Object.keys(draft) as DraftKey[]).filter((key) => !isSame(key, draft, saved)) : []),
    [draft, saved]
  )
  const secretMode = settings?.secret_key.mode ?? null
  const publishableError = draft
    ? (validatePublishableKey(draft.publishable_key) ?? modeMismatch(secretMode, draft.publishable_key.trim()))
    : null
  const hasErrors = changed.includes("publishable_key") && !!publishableError

  if (isLoading || !settings || !draft || !data) {
    return (
      <Container className="px-4 py-6 sm:px-6">
        <Text size="small" className="text-ui-fg-subtle">
          {isError ? `Impossibile caricare le impostazioni: ${loadError?.message ?? "errore"}` : "Caricamento…"}
        </Text>
      </Container>
    )
  }

  const set = <K extends DraftKey>(key: K, value: Draft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d))

  const save = (body: StripeSettingsUpdateBody, success: string, after?: () => void) =>
    update.mutate(
      { ...body, version: data.version },
      {
        onSuccess: () => {
          toast.success(success, { description: "Valgono subito, senza riavviare il server." })
          setConnection({ result: null, error: null })
          after?.()
        },
        onError: (e) =>
          toast.error(e.status === 409 ? "Modificate da un'altra sessione" : "Salvataggio non riuscito", {
            description: e.message,
          }),
      }
    )

  /** Passare a una chiave LIVE chiede sempre conferma: da quel momento gli incassi sono reali. */
  const confirmLive = async (key: string) => {
    if (stripeKeyMode(key) !== "live" || secretMode === "live") return true
    return prompt({
      title: "Usare una chiave LIVE?",
      description:
        "Con una chiave sk_live_ i clienti pagano davvero e i soldi arrivano sull'account Stripe di questa chiave. " +
        "Controlla che sia l'account giusto (usa “Prova prima di salvare”) e che la chiave pubblicabile sia pk_live_.",
      confirmText: "Sì, usa la chiave LIVE",
      cancelText: "Annulla",
      variant: "danger",
    })
  }

  const onSaveSecretKey = async (value: string, done: () => void) => {
    if (!(await confirmLive(value))) return
    save({ secret_key: value }, "Chiave segreta salvata", done)
  }

  const onSave = () => {
    if (!changed.length || hasErrors) return
    const body: StripeSettingsUpdateBody = {}
    const reset: StripeSettingKey[] = []
    for (const key of changed) {
      if (key === "publishable_key") {
        const v = draft.publishable_key.trim()
        if (v) body.publishable_key = v
        else reset.push("publishable_key")
      } else if (key === "payment_badges") {
        if (draft.payment_badges === null) reset.push("payment_badges")
        else body.payment_badges = draft.payment_badges
      } else {
        body.automatic_payment_methods = draft.automatic_payment_methods
      }
    }
    if (reset.length) body.reset = reset
    save(body, "Impostazioni Stripe salvate")
  }

  const onReset = async (key: StripeSettingKey) => {
    const ok = await prompt({
      title: `Ripristinare "${FIELD_LABELS[key]}"?`,
      description: "Il valore salvato nell'Admin viene cancellato: si torna a quello del .env del server (o a nessun valore).",
      confirmText: "Ripristina",
      cancelText: "Annulla",
    })
    if (ok) save({ reset: [key] }, `"${FIELD_LABELS[key]}" ripristinato`)
  }

  const onTest = (secretKey?: string) => {
    setConnection({ result: null, error: null })
    testConnection.mutate(secretKey ? { secret_key: secretKey } : {}, {
      onSuccess: (result) => setConnection({ result, error: null }),
      onError: (e) => setConnection({ result: null, error: e.message }),
    })
  }

  const toggleBadge = (badge: StripeBadge, checked: boolean) => {
    const current = draft.payment_badges ?? []
    const next = checked ? [...current, badge] : current.filter((b) => b !== badge)
    set("payment_badges", STRIPE_BADGES.filter((b) => next.includes(b)))
  }

  const { secret_key: secretKey, webhook_secret: webhookSecret, publishable_key: publishable } = settings
  const resetIfAdmin = (key: StripeSettingKey) => (settings[key].source === "admin" ? () => onReset(key) : undefined)

  return (
    <div className="flex flex-col gap-y-3 pb-24 md:pb-0">
      <Toaster />
      <Container className="flex flex-col gap-y-2 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <Heading level="h1">Stripe</Heading>
          <ModeBadge mode={data.status.mode} />
          {data.checkout.visible ? (
            <Badge size="2xsmall" color="green">Visibile al checkout</Badge>
          ) : (
            <Badge size="2xsmall" color="grey">Non visibile al checkout</Badge>
          )}
        </div>
        <Text size="small" className="text-ui-fg-subtle">
          Pagamenti con carta, Klarna, Apple Pay e Google Pay. I valori salvati qui hanno la precedenza sul .env del
          server e valgono subito (sugli altri server entro {data.propagation_seconds} secondi). Stripe va poi attivato
          sulle regioni (Impostazioni → Regioni → Fornitori di pagamento).
        </Text>
      </Container>

      {data.status.mode === "live" && (
        <Alert variant="error" className="text-pretty">
          <strong>Modalità LIVE.</strong> I clienti pagano davvero e gli incassi arrivano sull'account Stripe della chiave
          segreta. Cambiare le chiavi sposta gli incassi su un altro account.
        </Alert>
      )}
      {!data.checkout.visible && (
        <Alert variant="warning" className="text-pretty">
          <strong>I clienti non vedono Stripe al checkout.</strong> Manca:
          <ul className="mt-1 list-disc pl-4">
            {data.checkout.missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Alert>
      )}
      {data.checkout.visible && (
        <Text size="small" className="text-ui-fg-subtle px-1">
          Attivo nelle regioni: {data.checkout.regions.join(", ")}
        </Text>
      )}
      {data.status.issues.length > 0 && (
        <Alert variant="warning" className="text-pretty">
          <ul className="list-disc pl-4">
            {data.status.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </Alert>
      )}
      {!data.encryption_available && (
        <Alert variant="warning" className="text-pretty">
          Sul server manca SETTINGS_ENCRYPTION_KEY: chiave segreta e segreto del webhook non si possono salvare
          dall'Admin (restano quelli del .env). Le altre impostazioni funzionano.
        </Alert>
      )}

      {/* Chiavi API */}
      <Container className="divide-y p-0">
        <div className="px-4 py-4 sm:px-6">
          <Heading level="h2">Chiavi API</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Dashboard Stripe → Sviluppatori → Chiavi API. Usa le chiavi di test (sk_test_ / pk_test_) finché il negozio
            non è aperto.
          </Text>
        </div>
        <Field
          id="stripe-secret-key"
          label="Chiave segreta"
          description="Serve al server per creare e incassare i pagamenti. Salvata cifrata, mai mostrata per intero."
          badge={
            <>
              <SourceBadge source={secretKey.source} set={secretKey.set} />
              {secretKey.mode && <ModeBadge mode={secretKey.mode} />}
            </>
          }
          updatedAt={secretKey.updated_at}
          warning={secretKey.warning}
          onReset={resetIfAdmin("secret_key")}
        >
          <SecretEditor
            id="stripe-secret-key"
            masked={secretKey.masked}
            set={secretKey.set}
            disabled={!data.encryption_available}
            placeholder="sk_test_… o sk_live_…"
            validate={validateSecretKey}
            saving={update.isPending}
            onSave={onSaveSecretKey}
            onTest={(value) => onTest(value)}
            testing={testConnection.isPending}
            hint="Viene salvata cifrata e vale subito per i nuovi pagamenti. I pagamenti già aperti restano sull'account precedente."
          />
        </Field>
        <Field
          id="stripe-publishable-key"
          label="Chiave pubblicabile"
          description="Usata dal negozio per mostrare il modulo di pagamento. È pubblica. Vuota: il negozio usa NEXT_PUBLIC_STRIPE_KEY."
          badge={
            <>
              <SourceBadge source={publishable.source} set={!!publishable.value || publishable.source !== "default"} />
              {publishable.mode && <ModeBadge mode={publishable.mode} />}
            </>
          }
          updatedAt={publishable.updated_at}
          warning={publishable.warning}
          error={changed.includes("publishable_key") ? publishableError : null}
          onReset={resetIfAdmin("publishable_key")}
        >
          <Input
            id="stripe-publishable-key"
            size="small"
            autoComplete="off"
            spellCheck={false}
            placeholder="pk_test_… o pk_live_…"
            className="font-mono"
            value={draft.publishable_key}
            onChange={(e) => set("publishable_key", e.target.value)}
          />
        </Field>
        <div className="flex flex-col gap-y-3 px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Text size="small" className="text-ui-fg-subtle">
              Verifica la chiave segreta salvata leggendo l'account Stripe. Non crea pagamenti.
            </Text>
            <Button
              size="small"
              variant="secondary"
              className="w-full shrink-0 sm:w-auto"
              disabled={!secretKey.set}
              isLoading={testConnection.isPending}
              onClick={() => onTest()}
            >
              Prova connessione
            </Button>
          </div>
          <ConnectionResult result={connection.result} error={connection.error} />
        </div>
      </Container>

      {/* Webhook */}
      <Container className="divide-y p-0">
        <div className="px-4 py-4 sm:px-6">
          <Heading level="h2">Webhook</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Stripe avvisa il negozio quando un pagamento riesce o fallisce (3D Secure, Klarna…). Dashboard Stripe →
            Sviluppatori → Webhook → Aggiungi endpoint.
          </Text>
        </div>
        <div className="flex flex-col gap-y-2 px-4 py-4 sm:px-6">
          <Label size="small" weight="plus">
            URL dell'endpoint
          </Label>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 rounded-md bg-ui-bg-subtle px-3 py-2 font-mono text-ui-fg-base txt-compact-small break-all">
              {data.webhook.url}
            </code>
            <Copy content={data.webhook.url} />
          </div>
          <Label size="small" weight="plus" className="mt-2">
            Eventi da selezionare
          </Label>
          <div className="flex items-start gap-2">
            <ul className="min-w-0 flex-1 rounded-md bg-ui-bg-subtle px-3 py-2 font-mono text-ui-fg-base txt-compact-small">
              {data.webhook.events.map((event) => (
                <li key={event} className="break-all">
                  {event}
                </li>
              ))}
            </ul>
            <Copy content={data.webhook.events.join("\n")} />
          </div>
          <Text size="xsmall" className="text-ui-fg-muted">
            In locale: stripe listen --forward-to localhost:9000/hooks/payment/stripe_stripe
          </Text>
        </div>
        <Field
          id="stripe-webhook-secret"
          label="Segreto di firma del webhook"
          description="Mostrato da Stripe dopo aver creato l'endpoint (whsec_…). Senza, le notifiche di Stripe vengono rifiutate."
          badge={<SourceBadge source={webhookSecret.source} set={webhookSecret.set} />}
          updatedAt={webhookSecret.updated_at}
          warning={webhookSecret.warning}
          onReset={resetIfAdmin("webhook_secret")}
        >
          <SecretEditor
            id="stripe-webhook-secret"
            masked={webhookSecret.masked}
            set={webhookSecret.set}
            disabled={!data.encryption_available}
            placeholder="whsec_…"
            validate={validateWebhookSecret}
            saving={update.isPending}
            onSave={(value, done) => save({ webhook_secret: value }, "Segreto del webhook salvato", done)}
            hint="Viene salvato cifrato. Ogni endpoint (locale, staging, produzione) ha il suo segreto."
          />
        </Field>
      </Container>

      {/* Checkout */}
      <Container className="divide-y p-0">
        <div className="px-4 py-4 sm:px-6">
          <Heading level="h2">Checkout</Heading>
        </div>
        <Field
          id="stripe-automatic"
          label="Metodi di pagamento automatici"
          description="Acceso: il modulo di pagamento mostra i metodi attivi nella dashboard Stripe (carta, Klarna, Apple Pay, Google Pay…). Spento: solo carta."
          badge={<SourceBadge source={settings.automatic_payment_methods.source} />}
          updatedAt={settings.automatic_payment_methods.updated_at}
          warning={settings.automatic_payment_methods.warning}
          onReset={resetIfAdmin("automatic_payment_methods")}
        >
          <div className="flex items-center gap-x-2">
            <Switch
              id="stripe-automatic"
              checked={draft.automatic_payment_methods}
              onCheckedChange={(v) => set("automatic_payment_methods", v)}
            />
            <Text size="small">{draft.automatic_payment_methods ? "Metodi della dashboard Stripe" : "Solo carta"}</Text>
          </div>
        </Field>
        <Field
          id="stripe-badges"
          label="Loghi “pagamenti accettati”"
          description="Mostrati nel footer e nel carrello, solo per i metodi davvero disponibili. Klarna, Apple Pay e Google Pay solo se attivi su Stripe."
          badge={<SourceBadge source={settings.payment_badges.source} />}
          updatedAt={settings.payment_badges.updated_at}
          warning={settings.payment_badges.warning}
        >
          <div className="flex items-center gap-x-2">
            <Switch
              id="stripe-badges"
              checked={draft.payment_badges !== null}
              onCheckedChange={(v) => set("payment_badges", v ? (draft.payment_badges ?? ["visa", "mastercard", "amex"]) : null)}
            />
            <Text size="small">
              {draft.payment_badges === null ? "Decide il negozio (NEXT_PUBLIC_PAYMENT_BADGES o Visa, Mastercard, Amex)" : "Scelti qui"}
            </Text>
          </div>
          {draft.payment_badges !== null && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STRIPE_BADGES.map((badge) => (
                <div key={badge} className="flex items-center gap-x-2">
                  <Checkbox
                    id={`stripe-badge-${badge}`}
                    checked={draft.payment_badges?.includes(badge) ?? false}
                    onCheckedChange={(v) => toggleBadge(badge, v === true)}
                  />
                  <Label htmlFor={`stripe-badge-${badge}`} size="small">
                    {STRIPE_BADGE_LABELS[badge]}
                  </Label>
                </div>
              ))}
            </div>
          )}
        </Field>
      </Container>

      {/* Storico */}
      <Container className="divide-y p-0">
        <div className="px-4 py-4 sm:px-6">
          <Heading level="h2">Ultime modifiche</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Chi ha cambiato cosa e quando. I valori non vengono mai registrati.
          </Text>
        </div>
        {data.history.length === 0 ? (
          <div className="px-4 py-4 sm:px-6">
            <Text size="small" className="text-ui-fg-muted">
              Nessuna modifica dall'Admin: valgono le variabili del .env.
            </Text>
          </div>
        ) : (
          <ul className="divide-y">
            {data.history.map((entry, i) => (
              <li key={`${entry.created_at}-${entry.key}-${i}`} className="flex flex-col gap-0.5 px-4 py-3 sm:px-6">
                <Text size="small">
                  <strong>{FIELD_LABELS[entry.key] ?? entry.key}</strong> {ACTION_LABELS[entry.action]}
                </Text>
                <Text size="xsmall" className="text-ui-fg-muted">
                  {formatDate(entry.created_at)} · {entry.actor ?? entry.actor_id ?? "sistema"}
                </Text>
              </li>
            ))}
          </ul>
        )}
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
  label: "Stripe",
})

export default StripeSettingsPage
