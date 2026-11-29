# 11 – Piano delle funzionalità

Cosa manca rispetto a un e-commerce completo e in che ordine lo costruiamo. Dettaglia i blocchi di [05-pianificazione.md](05-pianificazione.md); ogni funzionalità segue le regole di [10-architettura.md](10-architettura.md).

## Stato di partenza (28/11/2026)

Il flusso d'acquisto è già nel codice dello starter: catalogo, categorie, scheda prodotto con varianti, carrello, checkout in più passi, conferma ordine, account cliente, B2B (aziende, preventivi, approvazioni). Nel database mancano invece la configurazione e i dati per vendere.

| Area | Stato | Nota |
| --- | --- | --- |
| Catalogo, varianti, categorie | Pronto | 8 prodotti demo da sostituire |
| Carrello e checkout | Pronto | Da verificare con un ordine end-to-end |
| Giacenze | Da configurare | 0 righe di inventory: niente è acquistabile |
| Regione e IVA | Da configurare | Solo regione "Europe", nessuna IVA italiana |
| Pagamenti | Da collegare | Solo pagamento manuale; Stripe predisposto nello storefront |
| Spedizioni | Da sviluppare | Due opzioni manuali a prezzo fisso, nessun corriere |
| Ricerca | Attiva (base) | Modulo Search di Medusa su Postgres FTS con filtri e faccette; Meilisearch in fase successiva ([ADR 0002](adr/0002-motore-di-ricerca.md)) |
| Testi | Da sviluppare | Solo inglese, design dello starter |
| Infrastruttura | Da sistemare | Cache e workflow in memoria, segreti di default |

## Fase 0 – Fondamenta (1–2 settimane)

Prima di aggiungere funzionalità, il progetto deve avere basi solide.

| # | Attività | Risultato |
| --- | --- | --- |
| 0.1 | Rami `master` e `develop` (creati), protezione dei rami, template di pull request | Flusso git di [06-esecuzione.md](06-esecuzione.md) operativo |
| 0.2 | ESLint, Prettier, TypeScript strict, Conventional Commits | Stile del codice uniforme |
| 0.3 | CI su GitHub Actions: lint, typecheck, test, build | Nessuna pull request rotta entra in `develop` |
| 0.4 | Giacenze di test e primo ordine end-to-end con pagamento manuale | Flusso d'acquisto verificato |
| 0.5 | Test e2e Playwright del percorso d'acquisto | La regressione principale è coperta da subito |
| 0.6 | Proof of concept: aggiornamento Medusa 2.8.4 → 2.22.x su un ramo | ADR 1: aggiorniamo ora o dopo l'MVP |
| 0.7 | Cartella `docs/adr/` con le prime decisioni | Decisioni tracciate |

## Fase 1 – MVP B2C: si può vendere (mesi 2–3)

Obiettivo: un cliente italiano trova un prodotto, paga con carta, riceve il pacco e può renderlo.

| # | Funzionalità | Tipo di lavoro | Dove |
| --- | --- | --- | --- |
| 1.1 | Store, regione Italia, IVA 22%, prezzi B2C IVA inclusa, solo EUR | Configurazione + script idempotente | `src/scripts/setup-store.ts` |
| 1.2 | **Pagamenti Stripe** (carte, Apple Pay, Google Pay) con webhook | Provider ufficiale + configurazione | `medusa-config.ts`, storefront già predisposto |
| 1.3 | **Spedizioni con corriere** tramite aggregatore: tariffe, etichette, tracking | Fulfillment provider (adapter) | `src/modules/shipping-<aggregatore>/` |
| 1.4 | Spedizione gratuita sopra soglia | Promozione | Admin |
| 1.5 | Email transazionali: conferma, spedito con tracking, rimborso | Notification provider + subscriber | `src/subscribers/`, template email |
| 1.6 | **Design system e grafica** del marchio, home con hero, header e footer | Sviluppo storefront | `tailwind.config.js`, `src/modules/layout`, `src/modules/home` |
| 1.7 | **Multilingua** dello storefront (italiano e inglese) | i18n | file di traduzione, routing per lingua |
| 1.8 | Ricerca: rifinire l'indice prodotti (campi, pesi, faccette) e configurare la ricerca per le cinque lingue; Meilisearch come provider quando servono errori di battitura e suggerimenti | Configurazione indice + provider (fase 2 dell'ADR 0002) | `platform/backend/src/search/`, `src/modules/search-meilisearch/` |
| 1.9 | Reso richiesto dal cliente nell'area account | Workflow core + pagina storefront | `account/orders/details` |
| 1.10 | Pagine legali, cookie banner GDPR, analytics con consenso | Storefront | pagine statiche, poi CMS |
| 1.11 | SEO: metadata, sitemap, dati strutturati `Product` | Storefront | `generateMetadata`, `next-sitemap` |
| 1.12 | Infrastruttura di produzione: Redis per cache, eventi, workflow e lock; segreti reali; Sentry | Configurazione | `medusa-config.ts`, ambienti |
| 1.13 | Il catalogo reale: categorie, prodotti, varianti, foto | Dati (Admin o import) | |

Criteri di uscita: Lighthouse mobile ≥ 90 sulle pagine chiave, e2e verdi, ordine reale di prova in staging con Stripe in modalità test, collaudo dei referenti.

## Fase 2 – Conversione e fidelizzazione (mesi 4–5, in parallelo al B2B)

| # | Funzionalità | Tipo di lavoro |
| --- | --- | --- |
| 2.1 | **PayPal** | Payment provider (plugin o adapter nostro) |
| 2.2 | Pagamento a rate (Klarna via Stripe, oppure Scalapay) | Configurazione o provider |
| 2.3 | **Recensioni e valutazioni** con moderazione dall'Admin | Modulo `review` + link a product + widget Admin |
| 2.4 | **Wishlist** | Modulo `wishlist` + link a customer e variant |
| 2.5 | Avviso "torna disponibile" | Modulo + subscriber su variazione giacenza |
| 2.6 | Carrelli abbandonati: email dopo 1 ora e 24 ore | Scheduled job + notification |
| 2.7 | Newsletter (Brevo, Klaviyo o simili) | Adapter + consenso |
| 2.8 | Punti di ritiro e locker nel checkout | Estensione del fulfillment provider + mappa |
| 2.9 | Visti di recente, prodotti correlati migliorati | Storefront + query |
| 2.10 | Login con Google e Apple | Auth provider |

## Fase 3 – B2B e multistore (mesi 4–5)

| # | Funzionalità | Tipo di lavoro |
| --- | --- | --- |
| 3.1 | Prezzi B2B IVA esclusa, listini per azienda e per quantità | Price list e customer group |
| 3.2 | Adattamento di preventivi e approvazioni ai processi aziendali | Workflow dello starter |
| 3.3 | Pagamento a fattura e bonifico per aziende approvate | Payment provider manuale con regole |
| 3.4 | Sales channel e storefront per ogni negozio | Configurazione + publishable key |
| 3.5 | Ruoli Admin | Secondo l'ADR 5 |
| 3.6 | Bundle composti dal cliente | Modulo `bundle` |
| 3.7 | CMS Payload per pagine, banner e blog | Nuovo progetto `platform/cms` |

## Fase 4 – Integrazioni italiane (mese 6)

| # | Funzionalità | Tipo di lavoro |
| --- | --- | --- |
| 4.1 | **Fattura elettronica SDI** per gli ordini B2B e su richiesta B2C | Modulo `invoicing` (adapter verso il servizio SDI) + subscriber su `order.placed` o capture |
| 4.2 | ERP o gestionale: prodotti, prezzi e giacenze in ingresso, ordini in uscita | Modulo `erp` (anti-corruption layer) + scheduled job + webhook |
| 4.3 | OSS: IVA del paese UE del cliente oltre la soglia | Regioni e aliquote |

## Più avanti (quando i volumi lo giustificano)

Raccomandazioni personalizzate, programma fedeltà e buoni regalo, app mobile, negozi fisici con cassa (POS offline-first) e registratore telematico, marketplace (Amazon e simili).

## Come si lavora su ogni funzionalità

1. Una breve analisi nella pull request o in un ADR se cambia l'architettura.
2. Backend: modulo o provider → workflow con compensazione → route con zod → subscriber → test.
3. Storefront: gateway in `lib/data` → componenti server-first → stati di caricamento, errore e vuoto → responsive e accessibilità → traduzioni.
4. Test unit e integrazione nel backend, e2e se tocca un percorso critico.
5. Pull request verso `develop` con CI verde e revisione.
6. Demo a fine sprint ai referenti.

## Prossimo passo

Fase 0, attività 0.1–0.5: rami git, strumenti di qualità, CI, giacenze di test e primo ordine end-to-end verificato con un test Playwright.
