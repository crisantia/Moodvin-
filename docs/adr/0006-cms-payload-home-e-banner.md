# ADR 0006 – Contenuti gestibili (home, banner, pagine) con Payload CMS

- **Data:** 12/12/2026
- **Stato:** accettata il 12/12/2026 · fase 1 (fondamenta, home, contenuti di categoria) implementata
- **Collegata a:** [ADR 0001](0001-base-b2b-starter-2-23.md) (stack: "CMS: Payload, da aggiungere"), [ADR 0002](0002-motore-di-ricerca.md) (cache e revalidate dello storefront)

## Contesto

- Oggi la home dello storefront è fissa nel codice: `modules/home/components/hero` e `featured-products`. I testi arrivano dalle traduzioni (`messages/*/hero.json`, `home.json`).
- Cambiare un banner, una foto o l'ordine delle sezioni richiede uno sviluppatore e un deploy.
- Il negozio vuole lavorare come con il Page Builder di Magento:
  - home costruita a blocchi, che si aggiungono, si spostano e si tolgono;
  - banner per categoria;
  - campagne a tempo (Black Friday, saldi);
  - tutto in 5 lingue (it, en, de, fr, es) e per negozio (B2C, B2B).
- Medusa non ha un page builder: l'Admin gestisce dati di commercio, non contenuti editoriali.
- In CLAUDE.md lo stack prevede già **Payload CMS** in `platform/cms/`, sullo stesso Postgres.

## Decisione

**Payload CMS 3** come applicazione separata, `platform/cms/`. Medusa resta la fonte unica di prodotti, prezzi e categorie. Payload gestisce solo i contenuti, che si riferiscono a Medusa per id o handle.

### Architettura

| Aspetto | Scelta |
| --- | --- |
| Applicazione | `platform/cms/`, una app Next.js con Payload 3 e un suo `package.json` (yarn 4). Non va dentro lo storefront: le versioni di Next.js si aggiornano in modo indipendente. |
| Database | Stesso server Postgres, **schema separato `payload`** (`schemaName` dell'adapter `@payloadcms/db-postgres`). Nessuna tabella condivisa con Medusa e nessuna chiave esterna verso Medusa. |
| Immagini | `@payloadcms/storage-s3` → SeaweedFS in locale, S3/R2 in produzione, prefisso `cms/`. Stessa configurazione `S3_*` di Medusa. |
| Docker | Servizio `cms` (porta 3001) nel compose locale e in produzione. Dominio di produzione `cms.<dominio>` dietro Caddy. |
| Utenti | Utenti Payload separati (redattori). Un accesso unico con l'Admin Medusa è rimandato a una fase successiva. |
| Lingue | Localizzazione di Payload: `it` predefinita, più `en`, `de`, `fr`, `es`. Se manca la traduzione si mostra l'italiano. |
| Bozze | Versioni e bozze attive, con **pubblicazione programmata** (data di inizio e di fine). |

### Contenuti (prima versione)

- **Pagine** (`pages`): `slug`, titolo, SEO, `layout` a blocchi. La home è la pagina con slug `home`.
- **Blocchi** (riusabili in tutte le pagine):
  - **Hero:** immagine desktop e immagine mobile separate, testo e bottone.
  - **Fila di banner:** 1–3 banner, ciascuno con un link.
  - **Carosello prodotti:** come sorgente una categoria, una collezione o prodotti scelti a mano. Prezzi e disponibilità si leggono **sempre da Medusa** al momento della visita, mai copiati nel CMS.
  - **Griglia categorie.**
  - **Testo e immagine.**
  - **Testo libero (rich text).**
  - **Barra vantaggi:** spedizione, resi, pagamenti.
- **Contenuto di categoria** (`category-content`):
  - riferimento alla categoria Medusa, tramite handle e id;
  - banner in testa alla categoria;
  - blocchi sotto la griglia;
  - testo SEO.
- **Banner** (`banners`): banner riusabili con validità da/a, così una campagna si prepara prima e si spegne da sola.
- Ogni contenuto ha un campo **negozi** (`b2c`, `b2b`), che segue il multistore già presente in `lib/stores`.

Per scegliere categorie e prodotti, il pannello Payload avrà un campo che cerca in Medusa tramite la Store API, con la publishable key. Il redattore sceglie da una lista e non deve copiare id a mano.

### Storefront

- Lettura dei contenuti in `src/lib/data/cms.ts`, tramite l'API REST di Payload, solo contenuti pubblicati, lato server.
- Le risposte vengono **validate con zod**: un contenuto malformato si scarta e non fa cadere la pagina.
- Cache di Next.js con tag `cms:<raccolta>:<slug>`. Un hook `afterChange` di Payload chiama `/api/revalidate` (già esistente, `REVALIDATE_SECRET`), così le modifiche sono online in pochi secondi.
- Un componente per blocco in `src/modules/cms/blocks/*`, **mobile first**, con `next/image` e le immagini mobile dedicate.
- **Ripiego:** se il CMS non risponde o la pagina non esiste, la home mostra quella attuale (hero e prodotti in evidenza). Il negozio non resta mai vuoto.
- **Anteprima:** il Draft Mode di Next.js, protetto da token, permette di vedere le bozze sullo storefront prima di pubblicarle.

## Alternative considerate

- **Page builder fatto in casa nell'Admin Medusa:**
  - nessun costo di servizi in più;
  - però vanno costruiti da zero editor, versioni, bozze, lingue e gestione immagini: mesi di lavoro per ottenere meno di quanto Payload offre già.
- **CMS in abbonamento (Contentful, Sanity, Storyblok, Builder.io):**
  - editor visuali maturi;
  - però hanno costi mensili che crescono con utenti e traffico, i dati stanno fuori dal nostro database e sono un'altra dipendenza esterna.
- **Strapi:**
  - open source e auto-ospitato come Payload;
  - però TypeScript e Next.js sono meno integrati, e lo stack ha già scelto Payload.
- **Payload dentro lo storefront**, nella stessa app Next:
  - un solo deploy;
  - però lega le versioni di Next.js dello storefront a quelle supportate da Payload, e un problema del CMS ferma il negozio.

## Fasi

1. **Fondamenta e home:**
   - app `platform/cms`, Docker locale e di produzione, schema `payload`, immagini su S3;
   - pagine e blocchi principali, rendering della home con ripiego, revalidate;
   - test.
2. **Categorie e campagne:** contenuto di categoria, banner a tempo, scelta di categorie e prodotti da Medusa.
3. **Pagine statiche e menu:**
   - spedizioni, resi, termini, privacy e contatti passano dal codice al CMS;
   - menu e mega menu, anche mobile.
4. **Anteprima dal vivo e accesso unico** con l'Admin Medusa.

## Test

- **Unit:**
  - parser zod delle risposte CMS;
  - mappatura blocchi → componenti;
  - regole di validità dei banner (date e negozio);
  - ripiego quando il CMS non è disponibile.
- **Integrazione:**
  - hook di revalidate di Payload verso lo storefront;
  - accesso in sola lettura ai contenuti pubblicati, con le bozze non visibili senza token.
- **Browser:** home e categoria a larghezza telefono e desktop, in 5 lingue.

## Conseguenze

- **Un servizio in più:** circa 300–500 MB di RAM. Va verificato lo spazio sul server di staging.
- **Nuove variabili:**
  - CMS: `PAYLOAD_SECRET`, `DATABASE_URL` con lo schema `payload`, `S3_*`, `STOREFRONT_REVALIDATE_URLS`;
  - storefront: `CMS_URL`.
- **Backup:** lo schema `payload` è nello stesso database, quindi i backup di Postgres lo coprono già.
- **Domande aperte:**
  - dominio definitivo del CMS;
  - chi saranno i redattori;
  - se il B2B avrà una home diversa dal B2C.

## Implementazione fase 1 (12/12/2026)

- **Versioni:** Payload 3.96.0 e Next.js 16.5.1 (supportato da Payload dalla 16.4.5), con React 19.3.1 come lo storefront.
- **Raccolte:**
  - `pages` (la home è lo slug `home`);
  - `category-content`, con blocchi sopra e sotto i prodotti;
  - `media`, salvata in WebP con le misure mobile 800, tablet 1280 e desktop 1920;
  - `users`, con i ruoli amministratore e redattore.
- **Blocchi:** hero, fila di banner, carosello prodotti, griglia categorie, immagine e testo, testo, barra vantaggi. Ogni blocco ha una finestra di visibilità ("visibile dal / fino al"), che lo storefront valuta a ogni visita.
- **Negozi:** campo `stores`. Vince il contenuto più specifico, e due contenuti con la stessa chiave e gli stessi negozi sono vietati (hook `uniquePerStores`).
- **Lingue:** i testi tradotti sono **obbligatori solo in italiano**. Con `required` Payload li pretende in tutte le lingue a ogni pubblicazione, il che impedisce di tradurre poco alla volta (emerso dai test). Il nome della pagina è interno e non tradotto; titolo e descrizione per Google sono nella scheda SEO, tradotti.
- **Collegamento a Medusa:** i blocchi salvano solo handle (categoria, collezione, prodotto), verificati sulla Store API quando si salva. Se Medusa non risponde si controlla solo il formato.
- **Sicurezza:**
  - l'API pubblica restituisce solo i contenuti pubblicati, mai le bozze;
  - si accettano solo link interni `/…` o `https://`;
  - l'HTML dei testi viene ripulito nello storefront (`sanitizeCmsHtml`).
- **Cache:** etichetta `catalog:cms` nello storefront. Il CMS la svuota alla pubblicazione (`/api/revalidate`) e in ogni caso scade dopo 5 minuti.
- **Produzione:** migration nello schema `payload` (`prodMigrations`, applicate all'avvio), immagine Docker con utente `node`, servizio `cms` dietro Caddy su `DOMAIN_CMS`.
- **Test:**
  - CMS: unit su revalidate, handle Medusa, ambiti, link e lingue; integrazione con Payload vero sullo schema `payload_test` (bozze, ambiti, validazioni, avviso allo storefront);
  - storefront: schema zod, regole di scelta e visibilità, sanitizer;
  - browser con Firefox a larghezza telefono e desktop;
  - ripiego verificato con il CMS spento.
- **Rimandato:**
  - campo di ricerca Medusa nel pannello (oggi si scrive l'handle, e viene verificato);
  - anteprima delle bozze sullo storefront;
  - pagine statiche e menu (fase 3).
