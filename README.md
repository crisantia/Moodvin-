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
| **meilisearch** | Ricerca prodotti | http://localhost:7700 |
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

### 5. Apri il negozio

http://localhost:8000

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
