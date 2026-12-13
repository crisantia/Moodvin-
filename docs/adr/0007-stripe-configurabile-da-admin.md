# ADR 0007 – Stripe configurabile dall'Admin

- **Data:** 13/12/2026
- **Stato:** accettata
- **Collegata a:** [ADR 0005](0005-impostazioni-configurabili.md) (impostazioni configurabili, modulo `appConfig`)

## Contesto

- Stripe era registrato in `medusa-config.ts` solo se c'era `STRIPE_API_KEY`; chiavi, segreto del webhook e metodi automatici arrivavano dal `.env` e il provider ufficiale (`@medusajs/payment-stripe`) crea il client Stripe **una volta, nel costruttore**: ogni modifica richiedeva accesso al server e un riavvio.
- Lo storefront leggeva la chiave pubblicabile e i loghi da `NEXT_PUBLIC_STRIPE_KEY` / `NEXT_PUBLIC_PAYMENT_BADGES`, inclusi nel build: ogni modifica richiedeva un rebuild.
- Le chiavi di pagamento decidono **dove arrivano gli incassi**: servono cifratura, validazione rigorosa, salvataggi atomici e uno storico di chi le ha cambiate.

## Decisione

### Responsabilità separate

| Livello | File | Cosa fa |
| --- | --- | --- |
| Resolver puro | `src/utils/stripe/settings.ts` | Schemi zod per campo (prefissi `sk_`/`rk_`, `pk_`, `whsec_`), modalità test/live dal prefisso, coerenza delle chiavi, precedenza **Admin > `.env` > nessun valore** campo per campo, maschera (`sk_test_••••4242`), vista Admin, configurazione pubblica. Nessun I/O, testato a parte. |
| Persistenza | modulo `appConfig` (ADR 0005) | Tabella `config_entry` sotto `stripe/…`; segreti AES-256-GCM con `SETTINGS_ENCRYPTION_KEY` e path come AAD; nuova tabella `config_audit_log`; contatore di revisione. |
| Lettura con cache | `src/utils/stripe/settings-source.ts` | `StripeSettingsSource`: TTL 30 s, una lettura alla volta, invalidazione per revisione di `appConfig`; versione del gruppo per l'optimistic locking. |
| Adapter sul provider ufficiale | `src/modules/stripe-configurable` | Estende i servizi ufficiali (mixin `withRuntimeSettings`), consuma solo impostazioni risolte, ricrea il client quando cambia la chiave. Nessuna modifica a `node_modules`. |
| Client per le verifiche | `src/utils/stripe/client.ts` | Client fetch senza retry, `accounts.retrieveCurrent` (o `balance.retrieve` per chiavi con restrizioni), errori tradotti senza mai riportare il messaggio di Stripe. |
| Orchestrazione | workflow `update-stripe-settings` | Lock, validazione, scrittura, evento. |
| Rotte sottili | `src/api/admin/stripe/settings/*`, `src/api/store/payment-config` | Validazione zod in `middlewares.ts`, delegano a workflow e helper. |

### Provider di pagamento: risoluzione a runtime

- `medusa-config.ts` registra **sempre** il modulo Payment con `resolve: "./src/modules/stripe-configurable"`, `id: "stripe"` e `dependencies: [appConfig]` (meccanismo ufficiale per avere un altro modulo nel container del modulo e quindi dei suoi provider). Le opzioni (`stripeProviderOptionsFromEnv`) sono il livello `.env`.
- Il modulo registra gli stessi 8 servizi del pacchetto ufficiale con gli **stessi identificatori**: gli id restano `pp_stripe_stripe`, `pp_stripe-ideal_stripe`… e il webhook `/hooks/payment/stripe_stripe`. Regioni e dashboard Stripe esistenti continuano a funzionare.
- **Sincrono contro asincrono.** I metodi ufficiali usano `this.stripe_` e `this.options_` in modo sincrono, la lettura delle impostazioni è asincrona. Scelta: ogni metodo pubblico (`initiatePayment`, `capturePayment`, `refundPayment`, `getWebhookActionAndData`…) prima fa `await ensureStripe_()` e poi chiama il metodo originale. `ensureStripe_` legge dalla cache (quasi sempre memoria, nessuna query), ricrea il client solo se la chiave segreta è cambiata e allinea `webhookSecret` e `automaticPaymentMethods`.
  - Scartato il "cache calda aggiornata al salvataggio": il provider vive nel container del modulo Payment e un workflow non lo raggiunge in modo pulito; inoltre servirebbe comunque una lettura asincrona all'avvio e con più istanze non basterebbe.
  - L'invalidazione arriva da `appConfig.getRevision()`: cresce dopo ogni `applyChanges`/`restore` confermato, la cache vale solo per la revisione con cui è stata letta. Sull'istanza che salva vale subito; sulle altre entro 30 s (TTL), come per CJ.
  - Una richiesta già partita durante un cambio di chiave può finire con il client nuovo: accettabile (cambio raro e voluto). I pagamenti già creati restano sull'account della chiave precedente.
- **Senza chiave segreta** il provider si registra comunque (`validateOptions` non fallisce) e ogni operazione fallisce con `NOT_ALLOWED` e un messaggio chiaro, prima di qualsiasi chiamata a Stripe. Un webhook senza segreto di firma viene rifiutato con un messaggio chiaro e un avviso nei log.
- La versione API resta quella del pacchetto ufficiale 2.23.1 (`2024-04-10`, non esportata: duplicata in `STRIPE_PROVIDER_DEFAULT_API_VERSION`, un test controlla che resti allineata).

### Salvataggio atomico e concorrenza

Workflow `update-stripe-settings`:

1. `acquireLockStep("app-config:stripe")`: salvataggi dello stesso gruppo in fila (in produzione il locking passa da Redis, quindi anche tra istanze). Compensazione: rilascio.
2. `validate-stripe-settings-update`: **prima di scrivere** controlla la versione (vedi sotto) e la coerenza delle chiavi effettive dopo l'aggiornamento (`sk_test_` con `pk_test_`, `sk_live_` con `pk_live_`, prefissi giusti), considerando anche i valori già salvati e il `.env`. Il formato dei singoli campi è già validato da zod nella rotta. Un problema già presente nel `.env` blocca solo le modifiche alle chiavi, non quelle ai loghi.
3. `save-config-values` (lo stesso step di CJ): tutti i campi in **una transazione** (tutto o niente), segreti cifrati, righe dello storico nella stessa transazione. Compensazione: ripristino dello snapshot grezzo di ogni percorso.
4. `releaseLockStep`.
5. `emitEventStep("stripe-settings.updated", { changed, actor_id })`: Medusa pubblica gli eventi dei workflow solo a workflow riuscito, quindi la revalidate dello storefront (subscriber `storefront-revalidate`, etichetta `payment-config`) parte solo dopo il commit; un errore di rete verso lo storefront viene solo registrato nei log e non annulla il salvataggio (la cache scade comunque entro 5 minuti).

**Concorrenza.** Il lock evita le scritture intrecciate; da solo però non evita che una sessione con dati vecchi sovrascriva il salvataggio di un'altra. Per questo GET restituisce `version` (impronta di campo + `updated_at` di ogni riga salvata) e l'Admin la rimanda: se è cambiata la risposta è **409** e nulla viene scritto. Scartata l'alternativa "una riga JSON per gruppo": avrebbe cambiato il formato di `appConfig` già usato da CJ e perso fonte/autore per campo.

### Admin

- `GET/POST /admin/stripe/settings`, `POST /admin/stripe/settings/test-connection` (con `secret_key` nel corpo prova una chiave nuova prima di salvarla; nulla viene scritto).
- Segreti mai restituiti: `{ set, masked, source, mode }`. La chiave pubblicabile è pubblica e si mostra per intero.
- Pagina **Impostazioni → Stripe** (`src/admin/routes/settings/stripe`): badge TEST/LIVE, avviso rosso in LIVE, conferma esplicita per passare a una chiave `sk_live_`, "Sostituisci" per i segreti, "Prova connessione" / "Prova prima di salvare", URL del webhook ed eventi da copiare, metodi automatici, loghi, storico delle modifiche.

### Storico (audit)

Nuova tabella `config_audit_log` nel modulo `appConfig`: percorso, azione (`set`, `reset`, `restore` per la compensazione), autore, data. **Mai il valore**, nemmeno cifrato. Vale per tutte le impostazioni di `appConfig` (anche CJ). Il modulo Audit di Medusa 2.23 (`@medusajs/medusa/audit`) farebbe lo stesso ma è un modulo **con licenza** (Medusa Cloud): in self-hosting non si carica.

### Permessi (RBAC)

Medusa 2.23 ha un modulo RBAC (`@medusajs/medusa/rbac`), ma anche questo è **con licenza**: senza, ogni utente Admin ha tutti i permessi. Le rotte dichiarano comunque `authorize({ resource: "store", operation: "read" | "update" })` (la risorsa core più vicina: non esiste una risorsa "payment provider"): oggi non fa nulla, con RBAC attivo limita le chiavi di pagamento a chi può modificare il negozio. Fino ad allora la mitigazione è: utenti Admin solo fidati, storico delle modifiche, conferma per le chiavi LIVE.

### Storefront

- `GET /store/payment-config` (chiave pubblicabile del negozio richiesta come le altre rotte store): `{ stripe: { enabled, publishable_key, mode }, payment_badges }`. Mai segreti.
- `enabled` = chiave segreta presente e chiavi coerenti. La chiave pubblicabile non è obbligatoria nel backend perché nei setup precedenti sta solo nello storefront.
- `src/lib/data/payment-config.ts` la legge lato server con l'etichetta di cache `payment-config` (svuotata dal backend al salvataggio). La pagina di checkout passa la chiave al `PaymentWrapper` a runtime; ripiego `NEXT_PUBLIC_STRIPE_KEY`.
- **Stripe non configurato**: il checkout e i loghi escludono i provider Stripe nativi (`lib/payments/config.ts`): meglio nessun metodo che uno che si rompe al pagamento. Se il backend non risponde, il negozio si comporta come prima (solo variabili d'ambiente).
- Loghi: Admin > `NEXT_PUBLIC_PAYMENT_BADGES` > `visa,mastercard,amex`.

## Alternative scartate

- **Modificare il provider ufficiale** o copiarne il codice: vietato dalle convenzioni del progetto e da mantenere a ogni aggiornamento di Medusa.
- **Un provider con id diverso** (es. `stripe-admin`): avrebbe cambiato `pp_stripe_stripe` e l'URL del webhook, rompendo regioni e dashboard Stripe già configurate.
- **Riavviare il server al salvataggio**: interrompe le richieste in corso e non funziona con più istanze.

## Conseguenze

- Migration del modulo `appConfig` (`config_audit_log`): `yarn medusa db:migrate`. Nuove dipendenze esplicite `@medusajs/payment-stripe` (stessa versione già installata) e `stripe`.
- Per salvare chiave segreta e segreto del webhook dall'Admin serve `SETTINGS_ENCRYPTION_KEY`; senza, si salvano solo chiave pubblicabile, metodi e loghi (le chiavi restano nel `.env`).
- Il provider è sempre registrato: `pp_stripe_stripe` e le varianti compaiono tra i provider anche senza chiavi; `setup-store.ts` lo aggiunge alle regioni solo se c'è una chiave segreta.
- Con più istanze un salvataggio vale sulle altre entro 30 s.
- Aggiornando `@medusajs/payment-stripe` controllare che i metodi pubblici del servizio base non siano cambiati (un metodo nuovo non avvolto userebbe il client corrente, senza ricaricare le impostazioni) e la versione API predefinita.
