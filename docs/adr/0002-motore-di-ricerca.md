# ADR 0002 – Motore di ricerca: modulo Search di Medusa, Postgres ora, Meilisearch dopo

- **Data:** 29/11/2026
- **Stato:** accettata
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

## Fase 2 – Meilisearch: cosa fare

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
