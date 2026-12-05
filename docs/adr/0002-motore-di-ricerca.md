# ADR 0002 – Motore di ricerca: modulo Search di Medusa, Postgres ora, Meilisearch dopo

- **Data:** 29/11/2026
- **Stato:** accettata · fase 2 (Meilisearch) attiva dal 29/11/2026
- **Collegata a:** [ADR 0001](0001-base-b2b-starter-2-23.md), punto 1.8 di [11-piano-funzionalita.md](../11-piano-funzionalita.md)

## Contesto

- Con la nuova base (Medusa 2.23.1) la ricerca usa il **modulo Search di Medusa** (`@medusajs/search`):
  - l'indice dei prodotti è definito in `platform/backend/src/search/product.ts` con `defineSearchIndex` e `search.define(...)`;
  - campi ricercabili con peso (titolo 3, descrizione 1), faccette (categorie, opzioni, etichette, prezzo per valuta) e filtro per `sales_channel_ids`, già adatto al multistore;
  - Store API: `POST /store/search`.
- Il modulo funziona a **provider**. Da `define-config` di Medusa 2.23.1:
  - self-hosted: `@medusajs/medusa/search-postgres` (full-text search nativo di PostgreSQL), che è quello attivo in locale (tabelle `search_index`, `search_postgres_index`, `search_pg_product_v1`);
  - Medusa Cloud: `search-medusa`.
- Lo storefront usa InstantSearch (`react-instantsearch`) tramite `@medusajs/instantsearch-adapter`, con un client di ricerca per negozio (publishable key dal `PublicStoreProvider`).
- Il container Meilisearch è avviato in `infrastructure/docker-compose.yml` ma non è collegato a niente.
- Requisiti in arrivo: cinque lingue (it, fr, de, es, en), tolleranza agli errori di battitura, autocompletamento e suggerimenti.

## Decisione

Restare sul **modulo Search di Medusa** come unico punto di integrazione e cambiare il motore sotto in base alla fase:

| Fase | Motore | Quando |
| --- | --- | --- |
| **1. Lancio** | `search-postgres` (Postgres FTS), già attivo | ora: nessun server in più, catalogo fino a qualche migliaio di prodotti |
| **2. Ricerca evoluta** | **Meilisearch** come provider del modulo Search | quando servono tolleranza agli errori, suggerimenti istantanei e multilingua di qualità: prevedibilmente con l'attivazione delle cinque lingue |
| **3. Suggerimenti popolari** | modulo nostro `search-analytics` | registra le ricerche (anonime) per "ricerche frequenti" e "ricerche senza risultati" |
| **4. Ricerca semantica** | embedding con `pgvector` in modalità ibrida | quando il catalogo e il traffico lo giustificano |

Regole:
- Lo storefront parla **solo** con `POST /store/search` tramite InstantSearch: cambiare motore non tocca il frontend.
- Ogni indice filtra per **sales channel**: un negozio non mostra mai prodotti di un altro.
- Campi, pesi e faccette si cambiano solo in `src/search/*` e sono coperti da test.

## Fase 2 – Meilisearch: attivata il 29/11/2026

Anticipata rispetto al piano perché serve al multilingua.

**Provider scelto:** `@luluhoc/medusa-search-meilisearch` 1.1.8 (MIT), provider del modulo Search di Medusa v2. Non esiste un provider ufficiale Medusa per Meilisearch.

| Valutato | Esito |
| --- | --- |
| Tipo di integrazione | Provider del modulo Search: usa il nostro `src/search/product.ts`, lo storefront non cambia |
| Revisione del codice (~3.600 righe compilate) | Nessuna esecuzione di comandi, nessun host esterno, nessuna lettura di variabili d'ambiente: la configurazione arriva da `medusa-config.ts` |
| Dipendenze | Solo il client `meilisearch` ^0.56 |
| Rischio | Un solo manutentore: versione fissata a `1.1.8`, aggiornamenti solo dopo revisione |
| `@rokmohar/medusa-plugin-meilisearch` | Scartato: plugin con API e Admin propri che aggira il modulo Search |

**Configurazione:**
- `medusa-config.ts`: modulo Search con provider `postgres` (resta registrato, come nel default di Medusa, per eliminare i vecchi indici al cambio di motore) e `meilisearch`, `default_provider: "meilisearch"`; attivo solo se `MEILISEARCH_HOST` è impostato, altrimenti resta Postgres FTS.
- `docker-compose.yml`: Meilisearch da v1.11 a **v1.56.2** (il provider richiede ≥ 1.12); `MEILISEARCH_HOST` e `MEILISEARCH_API_KEY` passati al backend.
- Al primo `db:migrate` Medusa ha ricostruito l'indice: `product (search-postgres -> meilisearch, product_v1 -> product_v2)`, 8 documenti.

**Verifica:**

| Prova | Risultato |
| --- | --- |
| Indice in Meilisearch | `product_v2`, 8 documenti |
| Errori di battitura (Meilisearch e pannello di ricerca dello storefront) | `mosue` → Mouse, `keybord` → Keyboard, `laptpo` → Laptop, `monitr` → Monitor |
| Pagina prodotti (`/store`) | 8 prodotti, faccette prezzo, categorie e opzioni (colore, memoria) |
| Typecheck e test unitari backend | 0 errori, 12/12 |

**Limiti aperti:**
- La pagina `/[countryCode]/search?q=` dello storefront usa `GET /store/products?q=` (ricerca nel database, senza tolleranza agli errori), non il modulo Search: va portata su `/store/search`.
- Il catalogo demo è solo in inglese: `cuffie` non trova "Headset". Lo risolve il multilingua (sotto).

### Prossimo passo: indici per lingua

1. Configurare le lingue del negozio in Medusa (`it-IT`, `fr-FR`, `de-DE`, `es-ES`, `en-US`) e tradurre i prodotti con il Translation Module (già attivo nella 2.23).
2. Dichiarare un indice per lingua (`product`, `product-it-IT`, …): il provider analizza ogni indice con la sua lingua e sceglie l'indice dal `locale` della richiesta. Va verificato come applicarlo al nostro indice (`src/search/product.ts`, con i campi prezzo e opzioni usati dallo storefront) rispetto a `defineProductSearchIndex` del pacchetto.
3. Lo storefront passa il `locale` alle ricerche (parte del lavoro su `app/[locale]`, vedi [12-multistore-multilingua.md](../12-multistore-multilingua.md)).

## Fase 2 – Meilisearch: piano originale

1. Verificare se esiste un provider Meilisearch per il modulo Search di Medusa 2.23 (ufficiale o della community, mantenuto e compatibile).
2. Se non esiste, scriverlo come modulo nostro `src/modules/search-meilisearch` che implementa l'interfaccia del provider (stesso schema di pagamenti e spedizioni: ports & adapters, vedi [10-architettura.md](../10-architettura.md)).
3. Un indice per lingua (o attributi localizzati) con le impostazioni della lingua: stemming, stop word, sinonimi.
4. Reindicizzazione completa con un job e aggiornamenti incrementali dagli eventi dei prodotti.
5. Confronto con Postgres FTS sulle stesse query (pertinenza, errori di battitura, tempi di risposta) prima di cambiare il provider predefinito.

## Alternative considerate

| Alternativa | Motivo dello scarto |
| --- | --- |
| OpenSearch / Elasticsearch (come Magento) | Potente ma pesante: server dedicati, molta memoria, competenze specifiche. Sproporzionato per la dimensione attuale |
| Algolia | Servizio a pagamento per ricerca, dati presso terzi; escluso dallo stack del progetto salvo decisione esplicita (CLAUDE.md) |
| Typesense | Simile a Meilisearch; Meilisearch è già nello stack e nel Docker |
| Ricerca scritta da zero | Nessun vantaggio rispetto al modulo Search di Medusa |

## Conseguenze

- Fase 1 senza costi né infrastruttura aggiuntiva; limiti noti: tolleranza agli errori e suggerimenti di base, stemming da configurare per ogni lingua.
- Il passaggio a Meilisearch è isolato nel backend e reversibile cambiando il provider.
- Il container Meilisearch resta acceso in locale per lo sviluppo della fase 2; in produzione si aggiunge solo quando la fase 2 parte.
- Le ricerche registrate in fase 3 sono dati di comportamento: vanno anonimizzate e coperte dall'informativa privacy (GDPR).

## Aggiornamento 29/11/2026 – Suggerimenti di categoria nel pannello

Scrivendo nel pannello di ricerca il cliente vede un blocco **Categories** cliccabile sopra i prodotti.

| Pezzo | Dove |
| --- | --- |
| Indice `category` (solo categorie attive e pubbliche, con handle e numero di prodotti pubblicati) | `platform/backend/src/search/category.ts`, trasformazione pura in `src/utils/search/category-document.ts` (test unitari) |
| Esposizione su `/store/search` | `allowed_indexes.category` in `src/api/store/search/middlewares.ts` |
| Sinonimi di base (camera → webcam, cuffie → headset, …) | `settings.provider_options.meilisearch.synonyms` negli indici `product` e `category` |
| Blocco nel pannello: stessa richiesta dei prodotti (InstantSearch `<Index>`) | `storefront/src/modules/layout/components/search/category-suggestions.tsx` |
| Unione delle due fonti senza doppioni | `storefront/src/lib/search/category-suggestions.ts` (test Vitest) |

Le due fonti:
1. categorie il cui nome corrisponde alla ricerca → pagina della categoria (`/categories/<handle>`);
2. categorie dei prodotti trovati ("camera" → webcam → Accessories) → pagina prodotti filtrata (`/store?product[refinementList][category][0]=…`).

Verifica nel browser: `camera` → Accessories + Webcam, `laptp` → Laptops, `cuffie` → Accessories + Headset, `monitor` → Monitors; clic su una categoria → pagina corretta e pannello chiuso.

Da fare: sinonimi per lingua (con gli indici per lingua), navigazione da tastiera nel pannello, reindirizzamento diretto con Invio quando la ricerca è una categoria, ricerche suggerite.
