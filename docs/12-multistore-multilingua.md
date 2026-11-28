# 12 – Multistore e multilingua: piano tecnico

Come trasformare l'attuale negozio unico in più negozi (multistore) e più lingue (multilingua) su un solo backend Medusa e un solo progetto Next.js. Segue le regole di [10-architettura.md](10-architettura.md) e dettaglia i punti 1.7 e 3.4 di [11-piano-funzionalita.md](11-piano-funzionalita.md).

## Ipotesi di lavoro (da confermare)

Le decisioni aperte di [09-rischi-decisioni.md](09-rischi-decisioni.md) non sono ancora prese. Il piano usa queste ipotesi; se cambiano, cambia la configurazione, non l'architettura.

| Decisione | Ipotesi | Effetto se cambia |
| --- | --- | --- |
| Negozi al lancio | 2: B2C (`<dominio>.it`) e B2B (`b2b.<dominio>.it`) | Aggiungere un negozio = una riga di configurazione + sales channel |
| Lingue al lancio | **Deciso:** italiano (predefinita), francese, tedesco, spagnolo, inglese (`it`, `fr`, `de`, `es`, `en`) | Aggiungere una lingua = un file di traduzione + traduzioni del catalogo |
| Catalogo | Condiviso, con prodotti esclusivi per canale dove serve | Cataloghi separati = assegnazione prodotti ai canali |
| Magazzino | Unico magazzino condiviso | Più magazzini = più stock location collegate ai canali |
| Paesi | Italia al lancio, poi Francia, Germania/Austria, Spagna (il passo naturale con le lingue scelte) | Nuovi paesi = nuove region con tasse e spedizioni |
| Nome a dominio | `<dominio>` segnaposto finché il marchio non è scelto | — |

## Stato attuale nel codice

- **Una sola publishable key**, letta da `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` in `src/lib/config.ts` (SDK) e in `src/middleware.ts`. È una variabile pubblica letta in fase di build: non può cambiare per dominio.
- **L'URL contiene il paese, non la lingua**: `app/[countryCode]/...`. Il middleware deduce il paese da URL, header geografico o `NEXT_PUBLIC_DEFAULT_REGION`.
- **Nessuna libreria i18n**: tutti i testi dell'interfaccia sono scritti in inglese nei componenti.
- **Medusa 2.8.4**: il Translation Module richiede la 2.22.7 o successiva (vedi [02-requisiti.md](02-requisiti.md)).
- **Cache**: il catalogo è in `force-cache` senza invalidazione; le chiavi di cache non distinguono negozio e lingua.

## Architettura obiettivo

```
 Richiesta  https://b2b.<dominio>.it/en/products/zaino
     │
     ▼
 Middleware Next.js
   1. host  → StoreConfig  (canale, publishable key, lingue, paese predefinito)
   2. path  → locale       (/en → "en"; assente → redirect alla lingua predefinita)
   3. cookie/geo → country (region Medusa per prezzi, tasse, spedizioni)
   4. passa store, locale, country agli handler (header interni)
     │
     ▼
 Pagine (RSC) → lib/data (gateway)
   ogni chiamata a Medusa porta: publishable key del negozio, region, locale
   cache taggata per  store + locale + area  (es. b2b:en:products)
     │
     ▼
 Medusa (un backend, un database)
   sales channel per negozio · region per paese · stock location · traduzioni
```

### Medusa: configurazione per negozio

| Oggetto Medusa | B2C | B2B |
| --- | --- | --- |
| Sales channel | `Web B2C` | `Web B2B` |
| Publishable key | `pk_b2c_…` collegata a `Web B2C` | `pk_b2b_…` collegata a `Web B2B` |
| Prodotti | tutti i prodotti B2C | prodotti B2B (anche condivisi con B2C) |
| Region | Italia, EUR, IVA 22%, prezzi IVA inclusa | Italia, EUR, prezzi IVA esclusa |
| Prezzi | listino base | price list per customer group "Aziende" |
| Stock location | Magazzino centrale | Magazzino centrale |

La configurazione si crea con uno **script idempotente** (`src/scripts/setup-stores.ts`) basato sui workflow core (`createSalesChannelsWorkflow`, `createApiKeysWorkflow`, `linkSalesChannelsToApiKeyWorkflow`, `linkSalesChannelsToStockLocationWorkflow`, `createRegionsWorkflow`), sullo stesso schema degli script di Fase 0. Mai configurazione a mano solo da Admin: deve essere ripetibile in staging e produzione.

### Storefront: un solo progetto per tutti i negozi

**1. Registro dei negozi (server-only).** Un modulo `src/lib/stores/registry.ts` con la mappa host → configurazione. Le chiavi arrivano da variabili d'ambiente server (non `NEXT_PUBLIC_`), così si cambiano senza ricompilare:

```ts
export type StoreConfig = {
  id: "b2c" | "b2b"
  hosts: string[]                 // ["<dominio>.it", "www.<dominio>.it", "localhost:8000"]
  publishableKey: string          // process.env.STORE_B2C_PUBLISHABLE_KEY
  locales: readonly Locale[]      // ["it", "fr", "de", "es", "en"]
  defaultLocale: Locale           // "it"
  defaultCountry: string          // "it"
}
```

Un host sconosciuto riceve una 404, mai un negozio "a caso".

**2. Il middleware risolve negozio, lingua e paese** e li passa alle pagine con header interni (`x-store-id`, `x-locale`, `x-country`). Il codice che oggi calcola il paese resta, ma lavora sulla region map **del negozio**, con una cache per negozio.

**3. Gateway dati per richiesta.** `src/lib/config.ts` oggi esporta un SDK unico. Si sostituisce con una funzione `getStoreContext()` (legge gli header del middleware) e ogni funzione di `src/lib/data/` passa `x-publishable-api-key`, `region_id` e lingua alla chiamata. Le pagine non cambiano: cambia solo il livello `lib/data`, come previsto dall'architettura.

**4. Cache per negozio e lingua.** I tag diventano `{store}:{locale}:{area}`; un subscriber Medusa su `product.updated`, `inventory-level.updated` e simili chiama una route di revalidation protetta (`/api/revalidate`) per invalidare solo ciò che è cambiato. Risolve anche il problema attuale del catalogo che non si aggiorna mai.

### Struttura degli URL

| Scelta | Decisione | Motivo |
| --- | --- | --- |
| Negozio | per dominio o sottodominio | separazione netta per SEO, cookie e tracciamento |
| Lingua | prefisso nel percorso: `/it/…`, `/en/…` | standard SEO, un solo dominio da gestire per negozio |
| Paese | cookie + selettore paese, non nell'URL | i paesi cambiano prezzi e tasse, non i contenuti; URL più puliti |
| Slug prodotto | tradotto per lingua quando disponibile | URL leggibili in ogni lingua |

Esempi: `<dominio>.it/it/prodotti/zaino-viaggio`, `<dominio>.it/en/products/travel-backpack`, `b2b.<dominio>.it/it/prodotti/zaino-viaggio`.

La cartella `app/[countryCode]` diventa `app/[locale]`. È il cambiamento più ampio del piano: tocca tutti i link interni (`LocalizedClientLink`) e le funzioni che leggono `countryCode`.

### Multilingua: tre livelli

| Livello | Strumento | Dove |
| --- | --- | --- |
| Testi dell'interfaccia (menu, pulsanti, checkout, errori, email) | **next-intl** con un file per lingua: `messages/{it,fr,de,es,en}.json` | storefront |
| Catalogo (prodotti, varianti, categorie, collezioni, opzioni, spedizioni) | **Translation Module** di Medusa (2.22.7+) | backend + Admin |
| Pagine e banner (home, chi siamo, blog) | Payload CMS, campi localizzati | `platform/cms` (Fase 3) |

Con cinque lingue la traduzione diventa un processo, non un'attività una tantum:
- **Testi dell'interfaccia**: l'italiano è la lingua sorgente; le altre quattro si traducono da file, con una revisione madrelingua prima del lancio. Un controllo in CI blocca chiavi mancanti in una delle cinque lingue.
- **Catalogo**: ogni nuovo prodotto nasce in italiano; le traduzioni si fanno dalla griglia del Translation Module o con un import, con un report dei prodotti non ancora tradotti per lingua.
- **Testi legali** (condizioni di vendita, privacy, recesso): traduzione professionale, non automatica, perché hanno valore contrattuale nei paesi di vendita.
- **Spazio nell'interfaccia**: il tedesco è in media più lungo del 30% rispetto all'inglese; pulsanti e menu vanno testati in `de`.

Regole:
- Nessuna stringa visibile scritta nei componenti: solo chiavi di traduzione. Una regola ESLint segnala i testi scritti a mano.
- Formati di numeri, prezzi e date con `Intl` secondo la lingua (`€ 1.259,00` in italiano, `€1,259.00` in inglese).
- Se una traduzione del catalogo manca, si mostra la lingua predefinita, mai un campo vuoto.
- SEO: `hreflang` per ogni lingua più `x-default`, `<html lang>`, sitemap per negozio e lingua, `canonical` per pagina.

## Fasi di lavoro

| # | Fase | Contenuto | Risultato verificabile |
| --- | --- | --- | --- |
| M0 | **Prova di aggiornamento Medusa** | Ramo `feat/medusa-upgrade`: 2.8.4 → 2.22.x, migrazioni, test unit e integrazione, verifica moduli B2B (company, quote, approval) e degli script di Fase 0 | ADR 1 con la decisione: si aggiorna ora o si rimanda |
| M1 | **Store context** | Registro negozi, middleware host → negozio, gateway `lib/data` per richiesta, chiavi in variabili server | Due host locali (es. `b2c.localhost`, `b2b.localhost`) mostrano cataloghi diversi |
| M2 | **Setup negozi in Medusa** | Script `setup-stores.ts`: sales channel, chiavi, region, link al magazzino; assegnazione prodotti ai canali | Script idempotente, verificato due volte |
| M3 | **Routing per lingua** | `app/[countryCode]` → `app/[locale]`, paese da cookie + selettore, redirect alla lingua predefinita | Tutti i link e il checkout funzionano in `/it`, `/fr`, `/de`, `/es`, `/en` |
| M4 | **Testi dell'interfaccia** | next-intl, estrazione di tutte le stringhe, IT completo, poi FR, DE, ES, EN; formati con `Intl`; controllo CI delle chiavi mancanti | Le cinque lingue complete, nessuna stringa in inglese nella versione italiana |
| M5 | **Catalogo tradotto** | Translation Module attivo (dopo M0), passaggio della lingua alle chiamate Medusa, slug tradotti | Prodotto con nome e descrizione in IT ed EN |
| M6 | **Cache e SEO** | Tag `{store}:{locale}:{area}`, revalidation da subscriber, `hreflang`, sitemap per negozio e lingua | Una modifica in Admin compare nel negozio entro pochi secondi |
| M7 | **Test** | e2e Playwright: acquisto in B2C nelle cinque lingue e in B2B/it; test del middleware (host sconosciuto, lingua mancante) | CI verde su tutte le combinazioni |

Ordine e dipendenze: M0 e M1 possono partire in parallelo. M2 dipende da M1. M3 e M4 non dipendono dall'aggiornamento di Medusa. M5 dipende da M0. M6 e M7 chiudono.

```
M0 Aggiornamento Medusa ───────────────────────────► M5 Catalogo tradotto ─┐
M1 Store context ──► M2 Setup negozi ──────────────────────────────────────┤
M3 Routing lingua ──► M4 Testi interfaccia ────────────────────────────────┼─► M6 Cache e SEO ─► M7 Test
```

## Sviluppo in locale

- Due host locali per i due negozi, aggiunti al file hosts di Windows (`127.0.0.1 b2c.localhost b2b.localhost`) o tramite `*.localhost`, che i browser risolvono già su 127.0.0.1.
- `STORE_CORS` e `AUTH_CORS` di Medusa in [docker-compose.yml](../infrastructure/docker-compose.yml) includono entrambi gli host.
- Le chiavi di sviluppo dei due negozi vanno in `platform/storefront/.env.local` (non versionato) e i nomi delle variabili in `.env.template`.

## Rischi

| Rischio | Mitigazione |
| --- | --- |
| L'aggiornamento a 2.22.x rompe i moduli B2B dello starter | M0 su ramo separato, test prima del merge; se costa troppo, multilingua del catalogo rimandato e testi interfaccia comunque tradotti (M3–M4) |
| Il refactoring di `[countryCode]` rompe link e checkout | Test e2e del percorso d'acquisto (Fase 0) eseguiti prima e dopo |
| Cookie di login condivisi o confusi tra negozi | Domini o sottodomini distinti, cookie senza dominio padre |
| Traduzioni mancanti al lancio | Fallback alla lingua predefinita e report delle traduzioni mancanti |
| Contenuto duplicato tra lingue per Google | `hreflang`, `canonical` e sitemap per lingua |

## Decisioni da prendere

- [ ] Nome del marchio e domini (sostituisce `<dominio>`)
- [ ] Numero di negozi al lancio e loro domini
- [x] Lingue al lancio: it, fr, de, es, en
- [ ] Catalogo e magazzino condivisi o separati
- [ ] Esito della prova M0: aggiornare Medusa prima o dopo l'MVP
