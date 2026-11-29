# ADR 0001 – Nuova base: Medusa B2B Starter ufficiale su Medusa 2.23.1

- **Data:** 28/11/2026
- **Stato:** accettata
- **Sostituisce:** la base `medusajs/b2b-starter-medusa` su Medusa 2.8.4

## Contesto

- Il progetto è nato dal repository `medusajs/b2b-starter-medusa`, fermo a Medusa 2.8.4 (giugno 2025). Il repository è **archiviato e dichiarato obsoleto** dal 09/04/2026.
- Il multilingua del catalogo (Translation Module) richiede Medusa 2.22.7 o successiva ([docs/12-multistore-multilingua.md](../12-multistore-multilingua.md)).
- Tra 2.8.4 e 2.23.1 ci sono 55 rilasci, con modifiche che rompono il nostro codice:
  - campi della Store API filtrati in silenzio (v2.21): il B2B al checkout perderebbe azienda e approvazioni;
  - Node 22.22 o superiore (v2.22);
  - Zod 4 (v2.13–2.14);
  - MikroORM integrato in Medusa (v2.11);
  - Admin con React 19, Tailwind 4 e Vite 8 (v2.23);
  - nessuna chiave segreta di default (v2.16).
- Il team Medusa mantiene il successore **`medusajs/b2b-starter`**: monorepo pnpm/Turborepo, Medusa 2.23.1, Next.js 16, stessi moduli company, quote e approval già adattati.

## Decisione

Adottare `medusajs/b2b-starter` (commit `165774d`, 27/11/2026) come base, mantenendo la struttura e le convenzioni del progetto:

- `platform/backend` e `platform/storefront` ricevono `apps/backend` e `apps/storefront` dello starter;
- **yarn 4 resta il package manager** (CLAUDE.md): i `package.json` dello starter non usano protocolli pnpm; gli `overrides` pnpm di `@types/react`/`@types/react-dom` diventano `resolutions` yarn; `packageManager: yarn@4.4.0` e `.yarnrc.yml` (`nodeLinker: node-modules`) restano;
- niente Turborepo: ogni app ha i suoi script e il suo container Docker, come prima;
- Docker su Node 22 (lo starter richiede `>=22.23.4`).

Riportato sopra la nuova base:

| Nostro lavoro | Esito |
| --- | --- |
| `medusa-config.ts`: storage S3 (SeaweedFS/S3/R2), SSL configurabile, `redisUrl` | riportato |
| Script `seed-inventory` (+ workflow, funzioni pure, test) | riportato: il nuovo seed crea ancora le varianti senza gestione del magazzino |
| Script `seed-shipping-profiles` (+ workflow, funzioni pure, test) | riportato: i prodotti del nuovo seed non hanno ancora uno shipping profile |
| Script `fix-shipping-option-rules`, `fix-tax-region-providers` | rimossi: il nuovo seed salva `enabled_in_store: "true"` e `provider_id: "tp_system"` |
| Multistore M1 (registro negozi, `getSdk()`, middleware per host) | riportato, esteso a sitemap, API, UCP e ricerca nel browser (`PublicStoreProvider` + client di ricerca per chiave) |

## Alternative considerate

- **Aggiornare in loco la 2.8.4 alla 2.23.1**: 11 modifiche che rompono il codice da adattare a mano, con rischio di rotture silenziose nel B2B, e aggiornamenti futuri sempre a nostro carico. Scartata.
- **Adottare anche pnpm e Turborepo dello starter**: avvicina allo starter, ma contraddice le convenzioni del progetto e la configurazione Docker. Rimandata: si può rivalutare con una ADR dedicata.

## Conseguenze

- Il database locale si ricrea: i dati iniziali arrivano dagli script di migrazione dello starter (`src/migration-scripts/`, eseguiti da `db:migrate`), non più da `yarn seed`. Backup del database 2.8.4 in `~/medusa-backups/`.
- Il Translation Module è disponibile: lingua dalla query `locale` o dall'header `x-medusa-locale`, gestione da Admin → Settings → Translations.
- Gli aggiornamenti futuri si fanno confrontando la nostra base con `medusajs/b2b-starter`.
- `yarn.lock` è rigenerato da zero: le versioni con `^` possono essere leggermente più recenti di quelle del `pnpm-lock.yaml` dello starter; le verifiche dopo l'installazione lo coprono.
- Il layout radice legge il negozio dall'host: le pagine sono generate per richiesta. L'ottimizzazione con cache per negozio è nella fase M6.
- I test di integrazione HTTP vanno rieseguiti sulla nuova base: con `@medusajs/test-utils` 2.8.4 non partivano in Docker (SSL forzato su host diversi da `localhost`).
