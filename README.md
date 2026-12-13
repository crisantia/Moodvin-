# Medusa E-commerce

E-commerce **B2C + B2B** basato su [Medusa v2](https://docs.medusajs.com) (backend headless) e **Next.js** (storefront), partendo dal Medusa B2B Starter ufficiale.

## Struttura

```
medusa-e-commerce/
├── infrastructure/          # Docker Compose per lo sviluppo locale
│   ├── docker-compose.yml
│   ├── .env
│   └── seaweedfs/s3.json    # Credenziali S3 locali
├── platform/
│   ├── backend/             # Medusa v2 (API + Admin)
│   └── storefront/          # Next.js (negozio)
├── docs/                    # Piano di progetto (Markdown, importabile in Notion)
├── CLAUDE.md                # Istruzioni per sviluppo con AI (Claude Code)
├── CREDENZIALI.local.md     # Credenziali locali personali (NON su git)
└── README.md
```

## Servizi (Docker)

| Servizio | A cosa serve | URL / Porta |
|---|---|---|
| **medusa** | Backend API + pannello Admin | http://localhost:9000/app |
| **storefront** | Negozio Next.js | http://localhost:8000 |
| **postgres** | Database | `localhost:5432` |
| **redis** | Cache / eventi | `localhost:6379` |
| **seaweedfs** | Storage file compatibile S3 (immagini) | S3: `localhost:8333` · UI: http://localhost:8888 |
| **meilisearch** | Motore della ricerca prodotti (v1.56) | http://localhost:7700 (dashboard, chiave: vedi [Ricerca](#ricerca-meilisearch)) |
| **mailpit** | Cattura email di test | http://localhost:8025 |

`medusa` e `storefront` partono solo con `--profile app`.

---

## Prerequisiti

- Windows con **WSL2** (Ubuntu)
- **Docker** dentro WSL (o Docker Desktop con integrazione WSL)
- **Git**
- (Facoltativo) **Node.js 22** con `nvm` + `corepack enable`, solo per l'autocompletamento in VSCode

Dopo aver installato Docker, aggiungi l'utente al gruppo `docker` e riavvia WSL (da PowerShell: `wsl --shutdown`), così non serve `sudo`:

```bash
sudo usermod -aG docker $USER
```

---

## Primo avvio (una volta sola)

### 1. Avvia tutti i servizi

```bash
cd infrastructure
docker compose --profile app up -d
docker compose logs -f medusa
```

Il primo avvio richiede alcuni minuti (download immagini + `yarn install`).
Attendi il messaggio:

```
✔ Server is ready on port: 9000
```

Poi premi `Ctrl+C` (i container restano attivi).

### 2. Completa i dati demo

I dati di esempio (prodotti, regioni, sales channel, publishable key) vengono creati automaticamente al primo avvio da `db:migrate`, tramite `src/migration-scripts/`. Poi attiva giacenze e spedizioni sui prodotti demo:

```bash
docker compose exec medusa yarn medusa exec ./src/scripts/seed-inventory.ts
docker compose exec medusa yarn medusa exec ./src/scripts/seed-shipping-profiles.ts
```

Entrambi gli script sono idempotenti: si possono rilanciare senza duplicare nulla.

### 3. Crea il tuo utente Admin

```bash
docker compose exec medusa yarn medusa user -e <tua-email> -p <tua-password>
```

| Opzione | Significato |
|---|---|
| `-e` | Email per accedere all'Admin |
| `-p` | Password |
| `-i` | (facoltativo) ID interno dell'utente |

Esempio solo per sviluppo locale: `-e admin@test.com -p supersecret`

> 🔐 Le credenziali del tuo utente locale annotale in **`CREDENZIALI.local.md`** nella root del progetto.
> Il file è escluso da git (`*.local.md` nel `.gitignore`): ognuno ha il proprio e non va mai committato.

### 4. Collega lo storefront (publishable key)

1. Apri http://localhost:9000/app e accedi
2. Vai su **Settings → Publishable API Keys** e copia la chiave `pk_...`
3. Incollala in `platform/storefront/.env.local`:
   ```
   NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_...
   ```
4. Riavvia lo storefront:
   ```bash
   docker compose restart storefront
   ```

> **Multistore**: lo storefront riconosce il negozio dal dominio (`localhost:8000` → B2C, `b2b.localhost:8000` → B2B). In sviluppo, se un negozio non ha una chiave propria, usa `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`. Quando i negozi avranno sales channel separati, aggiungi in `.env.local` una chiave per negozio (nomi e formato in `platform/storefront/.env.template`):
> ```
> STORE_B2C_PUBLISHABLE_KEY=pk_...
> STORE_B2B_PUBLISHABLE_KEY=pk_...
> ```
> In produzione ogni negozio **deve** avere la sua chiave: senza, il negozio risponde 404. Dettagli: [docs/12-multistore-multilingua.md](docs/12-multistore-multilingua.md).

### 5. Apri il negozio

http://localhost:8000

---

## Ricerca (Meilisearch)

La ricerca del negozio (pannello con la lente e pagina prodotti con i filtri) passa dal **modulo Search di Medusa**, che usa **Meilisearch** come motore. Decisione e dettagli: [docs/adr/0002-motore-di-ricerca.md](docs/adr/0002-motore-di-ricerca.md).

```
Negozio (InstantSearch) → POST /store/search → Medusa, modulo Search → Meilisearch
```

- L'indice dei prodotti è definito in `platform/backend/src/search/product.ts` (campi, pesi, filtri).
- Medusa crea e riempie l'indice da solo all'avvio (`db:migrate`) e lo aggiorna quando cambiano i prodotti.
- Il provider è `@luluhoc/medusa-search-meilisearch`, versione **fissata a 1.1.8**: aggiornarla solo dopo aver rivisto il codice della nuova versione.

### Avviare e verificare

```bash
docker compose up -d meilisearch
curl http://localhost:7700/health        # {"status":"available"}
```

**Dashboard**: http://localhost:7700 chiede solo una **API Key** (nessun utente): è il valore di `MEILI_MASTER_KEY` in `infrastructure/.env`, di default `masterKey123456`. Scegli l'indice `product_v2…` e prova a cercare.

Ricerca da terminale (anche con errori di battitura, es. `mosue` → Mouse):

```bash
K=masterKey123456
curl -s -H "Authorization: Bearer $K" http://localhost:7700/indexes                  # elenco indici
curl -s -H "Authorization: Bearer $K" -H "Content-Type: application/json" \
  -X POST http://localhost:7700/indexes/product_v2/search -d '{"q":"mosue","limit":3}'
```

Il nome dell'indice cambia quando cambia la sua definizione (`product_v2`, `product_v3`…): controllalo con l'elenco indici.

### Tornare a Postgres

Senza `MEILISEARCH_HOST` il backend usa la ricerca full-text di Postgres (il default di Medusa). Per tornarci: togli `MEILISEARCH_HOST` dalla sezione `medusa` di `docker-compose.yml` e ricrea il backend (`docker compose --profile app up -d --force-recreate medusa`). Al riavvio Medusa ricostruisce l'indice nel nuovo motore.

> In produzione: chiave master lunga e casuale, e per lo storefront solo chiavi di ricerca, mai la master key.

---

## Pagamenti (Stripe)

Le chiavi Stripe si impostano dall'**Admin → Impostazioni → Stripe** (http://localhost:9000/app/settings/stripe), senza riavviare nulla. Decisione e dettagli: [docs/adr/0007-stripe-configurabile-da-admin.md](docs/adr/0007-stripe-configurabile-da-admin.md).

- **Chiave segreta** (`sk_test_…` / `sk_live_…`) e **segreto del webhook** (`whsec_…`): salvati cifrati (serve `SETTINGS_ENCRYPTION_KEY` nel `.env` del backend), mostrati solo mascherati (`sk_test_••••4242`).
- **Chiave pubblicabile** (`pk_…`): lo storefront la legge a runtime da `GET /store/payment-config`; deve essere della stessa modalità della segreta (test con test, live con live: il salvataggio lo controlla).
- **Prova connessione**: legge l'account Stripe (id, nome, paese, pagamenti abilitati) con la chiave salvata o con una nuova prima di salvarla. Nessun pagamento.
- **Webhook**: la pagina mostra l'URL da copiare (`https://<api>/hooks/payment/stripe_stripe`) e gli eventi da selezionare nella dashboard Stripe. In locale: `stripe listen --forward-to localhost:9000/hooks/payment/stripe_stripe`.
- **Metodi automatici** (Klarna, Apple Pay… se attivi su Stripe) e **loghi "pagamenti accettati"** del negozio.
- Precedenza: Admin > variabili `STRIPE_*` del backend > nessun valore. Chi usava solo il `.env` non deve cambiare nulla.
- Senza chiave segreta Stripe resta registrato ma il negozio non lo offre. Dopo aver inserito le chiavi: Admin → Settings → Regions → aggiungere Stripe alla regione (o `yarn medusa exec ./src/scripts/setup-store.ts`).
- Lo storico (chi ha cambiato quale campo e quando, mai i valori) è in fondo alla pagina.

---

## Comandi quotidiani

Da eseguire dentro `infrastructure/`:

```bash
docker compose --profile app up -d        # avvia tutto
docker compose --profile app down         # ferma tutto (i dati restano)
docker compose ps                         # stato dei container
docker compose logs -f medusa             # log backend
docker compose logs -f storefront         # log storefront
docker compose restart medusa             # riavvia il backend
```

Backend (Medusa):

```bash
docker compose exec medusa yarn medusa db:migrate               # applica migration
docker compose exec medusa yarn medusa db:generate <modulo>     # genera migration dopo modifiche ai model
docker compose exec medusa yarn test:unit                       # test
```

### Dopo aver aggiornato il progetto da Git

Le dipendenze (`package.json` / `yarn.lock`) si installano da sole all'avvio dei container (`yarn install` nel comando di avvio). Se i container erano già accesi quando hai fatto `git pull`, riavviali per installare le librerie nuove e applicare le migration:

```bash
git pull
docker compose --profile app restart medusa storefront
docker compose logs -f medusa        # attendi "Server is ready", poi Ctrl+C
```

| Cosa è cambiato | Cosa fare |
|---|---|
| Dipendenze (`package.json`, `yarn.lock`) | `docker compose --profile app restart medusa storefront` |
| Model del database o indici di ricerca | lo stesso riavvio: il backend esegue `db:migrate` all'avvio |
| `docker-compose.yml` (servizi, versioni, variabili) | `docker compose --profile app up -d` (ricrea solo i container cambiati) |
| `.env.template` | confronta con il tuo `.env` / `.env.local` e aggiungi le variabili nuove |

Per aggiungere una libreria usa sempre yarn dentro il container (es. `docker compose exec storefront yarn add <pacchetto>`): il `docker-compose.yml` non va modificato, cambiano solo `package.json` e `yarn.lock`, da includere nel commit.

Se cambi variabili d'ambiente nel `docker-compose.yml`, ricrea il container:

```bash
docker compose --profile app up -d --force-recreate medusa
```

Reset completo (⚠️ cancella database, file e dati):

```bash
docker compose --profile app down -v
```

---

## Problemi comuni

| Errore | Causa | Soluzione |
|---|---|---|
| `permission denied ... docker.sock` | Utente non ancora nel gruppo `docker` attivo | `wsl --shutdown` da PowerShell e riapri Ubuntu (o `newgrp docker`) |
| `The server does not support SSL connections` | Medusa prova SSL verso il Postgres locale | Verifica `DATABASE_SSL=false` nel compose e ricrea il container |
| `relation "..." does not exist` durante il seed | Migration non ancora eseguite | Attendi "Server is ready" oppure `yarn medusa db:migrate`, poi rilancia il seed |
| `A valid publishable key is required` (storefront) | `.env.local` contiene ancora `pk_test` | Esegui i passi 2–4 del primo avvio |
| `Invalid email or password` (Admin) | Utente non creato | Esegui il passo 3 |
| Container `Exited (137)` | Memoria WSL insufficiente | In `C:\Users\<utente>\.wslconfig`: `[wsl2]` `memory=8GB`, poi `wsl --shutdown` |
| Medusa/storefront non raggiungibili dopo riavvio di `seaweedfs` | Condividono la sua rete | `docker compose restart medusa storefront` |
| La ricerca del negozio non trova niente / errore su `/store/search` | Meilisearch spento o riavviato | `docker compose up -d meilisearch`, poi `docker compose restart medusa` |
| Dashboard Meilisearch: chiave rifiutata | Chiave diversa da quella del container | Usa il valore di `MEILI_MASTER_KEY` in `infrastructure/.env` (default `masterKey123456`) |
| Meilisearch non parte dopo un cambio di versione | Dati del volume creati da una versione incompatibile | Il volume si può ricreare (l'indice si ricostruisce da Medusa): `docker compose rm -sf meilisearch && docker volume rm medusa-dev_meili_data && docker compose up -d meilisearch && docker compose restart medusa` |
| `A valid publishable key is required` dopo aver ricreato il database | La chiave cambia a ogni database nuovo | Copia la nuova chiave in `platform/storefront/.env.local` (passo 4) e riavvia lo storefront |

---

## Note tecniche

- **Rete**: `medusa` e `storefront` usano la rete del container `seaweedfs` (`network_mode: service:seaweedfs`), così `localhost` funziona uguale da browser e container. Per questo le porte 9000 e 8000 sono pubblicate sul servizio `seaweedfs`.
- **File storage**: il modulo `file-s3` di Medusa è attivo quando `S3_BUCKET` è impostato. In produzione basta cambiare le variabili `S3_*` per usare AWS S3 o Cloudflare R2.
- **Database SSL**: `DATABASE_SSL=false` solo in locale; in produzione omettere la variabile.
- **Prima della produzione**: passare cache, event bus, workflow engine e locking da in-memory a Redis in `medusa-config.ts`.
- Le credenziali in `.env` e `seaweedfs/s3.json` sono **solo per sviluppo locale**.

## Documentazione

- Medusa: https://docs.medusajs.com
- Next.js: https://nextjs.org/docs
- SeaweedFS: https://github.com/seaweedfs/seaweedfs/wiki
