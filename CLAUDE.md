# CLAUDE.md

Guida per Claude Code (e per gli sviluppatori) su questo progetto.

## Progetto

E-commerce **B2C + B2B** basato su **Medusa v2** (headless) partendo dal Medusa B2B Starter ufficiale (`medusajs/b2b-starter`, vedi `docs/adr/0001-base-b2b-starter-2-23.md`).
Obiettivo: avere le funzionalità tipiche di Magento (prodotti configurabili, bundle, resi/rimborsi, listini B2B, preventivi) su uno stack moderno TypeScript.

## Struttura

```
medusa-e-commerce/
├── infrastructure/          # Docker Compose per lo sviluppo locale
│   ├── docker-compose.yml   # postgres, redis, seaweedfs (S3), meilisearch, mailpit + medusa/storefront/cms (profile "app")
│   └── .env
└── platform/                # Codice applicativo
    ├── backend/             # Medusa 2.23 (API + Admin) — TypeScript, yarn 4, Node 22
    │   └── src/
    │       ├── modules/     # Moduli custom (company, quote, approval) — data model + service
    │       ├── workflows/   # Workflow e step (logica di business)
    │       ├── api/         # Route API: store/ (pubbliche), admin/ (backoffice), middlewares.ts
    │       ├── links/       # Module links tra moduli diversi
    │       ├── subscribers/ # Handler di eventi
    │       ├── jobs/        # Scheduled jobs
    │       ├── admin/       # Estensioni Admin dashboard (widget, route)
    │       ├── migration-scripts/ # Dati iniziali (seed), eseguiti da db:migrate
    │       └── scripts/     # Script idempotenti (seed-inventory, seed-shipping-profiles)
    ├── cms/                 # Payload CMS 3 (home, banner, contenuti categorie) — schema "payload" nello stesso Postgres
    │   └── src/             # collections/, blocks/, fields/, hooks/, lib/ (puro, testato), migrations/, seed/
    └── storefront/          # Next.js 16 (App Router) + React 19 + Tailwind
        └── src/
            ├── app/[countryCode]/  # Route per paese
            ├── modules/            # Componenti UI per area (cart, checkout, products, quotes…)
            └── lib/                # data/ (gateway verso Medusa), stores/ (multistore: registro negozi, getSdk()), config
```

CMS: `platform/cms/` (Payload CMS, vedi `docs/adr/0006-cms-payload-home-e-banner.md`).

## Stack deciso

- Commerce: Medusa v2 · Frontend: Next.js + Tailwind · DB: PostgreSQL 16 · Cache/eventi: Redis 7
- Ricerca: Meilisearch · File: modulo file-s3 → SeaweedFS (locale) / AWS S3 o R2 (prod) · Email: Mailpit (locale)
- Pagamenti: Stripe + PayPal · CMS: Payload 3 (`platform/cms`)
- NON usare: Magento, microservizi/Kubernetes, Algolia (salvo decisione esplicita).

## Comandi

Tutti i comandi Docker si lanciano da `infrastructure/`.

```bash
# Solo servizi di supporto
docker compose up -d
# Tutto (anche backend e storefront)
docker compose --profile app up -d
docker compose logs -f medusa

# Dentro il container backend
docker compose exec medusa yarn medusa db:migrate
docker compose exec --user node medusa yarn medusa db:generate <nomeModulo>   # dopo modifiche ai data model
docker compose exec medusa yarn medusa exec ./src/scripts/seed-inventory.ts          # giacenze sulle varianti demo
docker compose exec medusa yarn medusa exec ./src/scripts/seed-shipping-profiles.ts  # profilo di spedizione sui prodotti
docker compose exec medusa yarn medusa user -e admin@test.com -p supersecret -i admin
docker compose exec medusa yarn test:unit
docker compose exec medusa yarn test:integration:http
docker compose exec storefront yarn test
docker compose exec cms corepack yarn test        # unit CMS
docker compose exec cms corepack yarn test:int    # integrazione CMS (schema payload_test, non tocca i dati)
docker compose exec cms corepack yarn seed        # home iniziale nel CMS (idempotente)
docker compose exec cms corepack yarn generate:types   # dopo modifiche a collections/blocks
docker compose exec cms sh -c "PAYLOAD_DB_PUSH=false corepack yarn migrate:create <nome>"  # migration per la produzione
```

Comandi che creano file nel progetto (`db:generate`, script che scrivono file): usare `--user node`, così i file
appartengono al tuo utente e non a `root` (altrimenti git non riesce a cancellarli cambiando ramo).

URL locali: storefront http://localhost:8000 · admin http://localhost:9000/app · CMS http://localhost:3001/admin · mailpit http://localhost:8025 · meilisearch http://localhost:7700 · seaweedfs S3 http://localhost:8333 (filer UI http://localhost:8888)

## Convenzioni

- Package manager: **yarn** (v4, via corepack). Non usare npm/pnpm, non creare `package-lock.json`.
- Linguaggio: **TypeScript** ovunque, niente `any` se evitabile.
- Backend, seguire i pattern di Medusa v2:
  - Nuove entità → un **modulo** in `src/modules/<nome>` (model + service + index), registrato in `medusa-config.ts`.
  - Logica di business → **workflow** con step (con compensazione) in `src/workflows/`, non direttamente nelle route.
  - Relazioni tra moduli → **module links** in `src/links/`, mai foreign key dirette tra moduli.
  - Route API → `src/api/store/...` o `src/api/admin/...` con validazione (zod) in `middlewares.ts`.
  - Dopo modifiche ai model: generare e applicare le migration.
- Storefront: data fetching lato server in `src/lib/data/`, componenti in `src/modules/<area>/`.
  - Mai il client Medusa unico: lato server `getSdk()` da `@/lib/stores/context` (chiave del negozio dall'host), nel browser `usePublicStore()`.
- Non modificare `node_modules` né il core di `@medusajs/*`: estendere tramite moduli, workflow hooks, links.
- File `.env` / `.env.local` non vanno committati (già in `.gitignore`).

## Note

- Base: Medusa **2.23.1** dal nuovo B2B Starter; cache e workflow engine usano i default di Medusa → da passare a Redis prima della produzione.
- I dati iniziali arrivano da `src/migration-scripts/` (eseguiti una volta da `db:migrate`); non esiste più `yarn seed`.
- Prima di `db:generate` controllare i file `.snapshot-*.json`: un bug noto (v2.13.6–2.15.1) poteva generare migration che cancellano tabelle.
- Database SSL: `DATABASE_SSL=false` in locale; in produzione omettere la variabile (SSL attivo).
- File storage: in `medusa-config.ts` il modulo `file-s3` si attiva se `S3_BUCKET` è impostato. Per passare in produzione cambiare solo le variabili `S3_*` (togliere `S3_ENDPOINT` per AWS S3).
- Rete Docker: `medusa` e `storefront` usano `network_mode: service:seaweedfs`, quindi le loro porte (9000, 8000) sono pubblicate sul servizio `seaweedfs`. Se si riavvia `seaweedfs`, riavviare anche `medusa` e `storefront`.
- Lo storefront richiede `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` in `platform/storefront/.env.local` (da Admin → Settings → Publishable API Keys); con il multistore ogni negozio ha `STORE_<ID>_PUBLISHABLE_KEY` e `STORE_<ID>_HOSTS` (vedi `.env.template`).
- Ricerca: modulo Search di Medusa con provider Meilisearch (`@luluhoc/medusa-search-meilisearch`, versione fissata 1.1.8) se `MEILISEARCH_HOST` è impostato, altrimenti Postgres FTS. Indice in `src/search/product.ts`. Vedi `docs/adr/0002-motore-di-ricerca.md` e la sezione Ricerca del README.
- Bundle personalizzabili (stile Magento) non sono nativi: vanno implementati come modulo custom.
- CMS (Payload): il container `cms` gira come utente `node` (file tuoi, non di root). In sviluppo lo schema si
  sincronizza da solo; per la produzione dopo ogni modifica a collections/blocks serve una migration
  (`migrate:create`), applicata da sola all'avvio. Lo storefront legge i contenuti con `CMS_URL` e, se il CMS
  non risponde, mostra la home predefinita. Aggiungere un blocco = `platform/cms/src/blocks` + schema zod in
  `storefront/src/lib/cms/schema.ts` + componente in `storefront/src/modules/cms/blocks`.
- Documentazione: https://docs.medusajs.com
