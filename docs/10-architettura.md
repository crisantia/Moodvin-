# 10 – Architettura e linee guida tecniche

Come è costruito il sistema, quali pattern usiamo e quali regole valgono per tutto il codice. Ogni nuova funzionalità del [piano](11-piano-funzionalita.md) segue questo documento; le eccezioni si decidono con un ADR (vedi in fondo).

## 1. Principi

1. **Monolite modulare, non microservizi.** Un solo backend Medusa diviso in moduli isolati (bounded context). Si estrae un servizio solo quando un modulo ha bisogni di scala o di rilascio diversi dal resto, e lo si decide con un ADR.
2. **Il core di Medusa non si tocca.** Si estende con moduli, workflow, hook, link, provider e route. Mai modifiche a `node_modules` o fork di `@medusajs/*`.
3. **Ogni sistema esterno sta dietro un'interfaccia nostra.** Pagamenti, corrieri, SDI, ERP ed email si cambiano sostituendo un adapter, senza toccare la logica di business.
4. **La logica di business vive nei workflow**, non nelle route e non nei componenti React.
5. **Server-first nello storefront.** Rendering e dati lato server; JavaScript nel browser solo dove serve interazione.
6. **Mobile-first e accessibile.** Si progetta per il telefono, poi si allarga. WCAG 2.2 AA come requisito, non come rifinitura.
7. **I nostri identificativi sopravvivono alla piattaforma.** SKU, codice cliente e numero fattura sono le chiavi di business; gli ID interni di Medusa (`prod_01H…`) non escono dal sistema.

## 2. Vista d'insieme

```
                         ┌──────────────────────────────────────────────┐
  Browser / mobile ────► │ Storefront Next.js (RSC, Server Actions)     │
                         │  app/ → modules/ → lib/data (gateway)        │
                         └───────────────┬──────────────────────────────┘
                                         │ Store API (publishable key per canale)
  Admin (operatori) ───► ┌───────────────▼──────────────────────────────┐
                         │ Medusa v2 – monolite modulare                │
                         │                                              │
                         │  API (route + zod) → Workflow (saga) → Moduli │
                         │                         │                    │
                         │        eventi ◄─────────┘ subscriber, job    │
                         │                                              │
                         │  Moduli core: product, cart, order, pricing, │
                         │  inventory, fulfillment, payment, promotion… │
                         │  Moduli nostri: company, quote, approval,    │
                         │  review, wishlist, invoicing, shipping-…     │
                         │                                              │
                         │  Provider (adapter): Stripe, PayPal,         │
                         │  corriere/aggregatore, SDI, email, ERP       │
                         └──┬─────────┬──────────┬──────────┬───────────┘
                            │         │          │          │
                        PostgreSQL  Redis   Meilisearch   S3 (R2/S3)
                                  (cache, eventi,
                                   workflow, lock)
```

## 3. Backend: pattern e dove si applicano

| Pattern | Dove in Medusa | Perché |
| --- | --- | --- |
| **Monolite modulare / bounded context (DDD)** | `src/modules/<nome>`: data model + service + index | Ogni area ha i suoi dati e le sue regole; nessun modulo legge le tabelle di un altro |
| **Module link** al posto delle foreign key | `src/links/` | Relazioni tra moduli senza accoppiarli; un modulo si può sostituire o rimuovere |
| **Saga con compensazione** | `src/workflows/`: step con `compensate` | Operazioni su più moduli e sistemi esterni senza transazione unica: se un passo fallisce, quelli fatti si annullano |
| **Ports & adapters (esagonale)** | Provider: `AbstractPaymentProvider`, `AbstractFulfillmentProviderService`, notification e file provider, più moduli adapter nostri (`invoicing`, `erp`) | La logica dipende dall'interfaccia, il fornitore è un dettaglio sostituibile |
| **Strategy** | Più provider registrati per lo stesso modulo (Stripe e PayPal; corriere A e B), scelti per regione o opzione di spedizione | Comportamento intercambiabile a runtime senza `if` sparsi |
| **Anti-corruption layer** | Moduli `erp` e `invoicing`: mapper tra il modello del sistema esterno e il nostro | Il modello dati di un gestionale esterno non entra nel nostro dominio |
| **Event-driven (domain events)** | `src/subscribers/` su eventi come `order.placed`, `shipment.created` | Effetti collaterali disaccoppiati: email, indicizzazione, invio fatture |
| **CQRS leggero** | Letture con `query.graph()` su più moduli; scritture solo tramite workflow | Letture flessibili e veloci, scritture sempre validate e tracciabili |
| **Workflow hook** | `src/workflows/hooks/` | Si aggiunge logica ai workflow core (es. validare il carrello B2B) senza riscriverli |
| **Idempotenza** | Webhook di pagamento e corrieri; job di sincronizzazione | Gli eventi esterni arrivano anche due volte: rielaborarli non deve duplicare effetti |
| **Scheduled job** | `src/jobs/` | Sincronizzazioni periodiche (giacenze, tracking, pulizia carrelli) fuori dalle richieste utente |

### Il flusso di una richiesta che scrive

```
Route  src/api/store/.../route.ts
  1. valida input (zod in middlewares.ts) e autenticazione
  2. chiama UN workflow
Workflow  src/workflows/<area>/workflows/<azione>.ts
  3. step 1 → step 2 → step 3   (ognuno con compensate)
  4. emette eventi
Subscriber  src/subscribers/<evento>.ts
  5. effetti collaterali asincroni (email, indice di ricerca, ERP)
```

Una route non contiene logica di business e non chiama direttamente i service di più moduli.

### Struttura di un modulo nostro

```
src/modules/review/
├── models/review.ts          # data model (model.define)
├── service.ts                # MedusaService({ Review }) + metodi di dominio
├── index.ts                  # Module(REVIEW_MODULE, { service })
├── migrations/               # generate con db:generate, mai scritte a mano
└── __tests__/service.spec.ts
src/workflows/review/
├── steps/create-review.ts    # step con compensate
└── workflows/create-review.ts
src/api/store/products/[id]/reviews/route.ts
src/api/middlewares.ts        # schema zod della route
src/links/product-review.ts   # link verso il modulo product
```

### Integrazioni esterne: lo schema comune

Ogni integrazione (Stripe, PayPal, aggregatore spedizioni, SDI, ERP) ha:

- un **adapter** che implementa l'interfaccia Medusa (provider) o la nostra (modulo adapter);
- **configurazione solo da variabili d'ambiente**, con validazione all'avvio;
- **webhook** con verifica della firma, idempotenza tramite ID evento e risposta rapida (il lavoro pesante va in un workflow o job);
- **retry con backoff** e timeout espliciti sulle chiamate in uscita;
- un **modo sandbox** per sviluppo e test, mai le chiavi di produzione in locale.

## 4. Storefront: architettura e pattern

| Scelta | Regola |
| --- | --- |
| **React Server Components di default** | `"use client"` solo per componenti interattivi (selettore varianti, carrello, form). Il resto si rende sul server |
| **Server Actions per le mutazioni** | Aggiungi al carrello, checkout, login. Niente chiamate fetch dal browser verso Medusa con logica sparsa |
| **Data gateway in `src/lib/data/`** | Unico punto che parla con Medusa (js-sdk). Pagine e componenti non chiamano l'SDK direttamente. Cambiare backend significa riscrivere questo livello |
| **Moduli per area funzionale** | `src/modules/<area>/{components,templates}`: products, cart, checkout, account, search… |
| **Cache e revalidation** | Catalogo in cache con tag (`products`, `categories`) e invalidazione mirata; carrello e account mai in cache |
| **Composizione, non ereditarietà** | Componenti piccoli e componibili; varianti di stile via props, non copie del componente |
| **Stato** | Stato server (carrello, utente) dal server; stato UI locale in React. Nessun store globale finché non serve davvero |
| **Validazione** | Gli stessi schemi zod per i form lato client e per le Server Actions |
| **Errori** | `error.tsx` e `not-found.tsx` per ogni gruppo di route; mai pagine bianche |

### Design system e responsive

- **Token di design** (colori, tipografia, spaziature, raggi) definiti una volta in `tailwind.config.js` e variabili CSS. Nessun colore scritto a mano nei componenti.
- **Mobile-first**: classi base per il telefono, breakpoint `sm/md/lg/xl` per allargare. Target touch di almeno 44×44 px.
- **Componenti base** (Button, Input, Select, Modal, Drawer, Badge, Price) in un unico punto, accessibili da tastiera e con focus visibile.
- **Immagini** sempre con `next/image`, dimensioni dichiarate e formati moderni (AVIF/WebP).
- **Accessibilità**: HTML semantico, label su ogni campo, contrasto AA, navigazione da tastiera verificata, `prefers-reduced-motion` rispettato.
- **Multilingua**: testi fissi in file di traduzione (libreria i18n per Next.js, es. next-intl), nessuna stringa scritta nei componenti; contenuti commerce dal Translation Module di Medusa.

### Budget di performance (build di produzione, mobile)

| Metrica | Obiettivo |
| --- | --- |
| LCP | < 2,5 s |
| INP | < 200 ms |
| CLS | < 0,1 |
| Lighthouse Performance / Accessibilità / SEO | ≥ 90 / ≥ 95 / ≥ 95 |
| JavaScript iniziale per pagina | < 200 KB compressi |

### SEO

Metadata per pagina (`generateMetadata`), URL leggibili per lingua, sitemap e robots, dati strutturati schema.org (`Product`, `Offer`, `BreadcrumbList`, `Organization`), canonical e `hreflang` per il multilingua.

## 5. Qualità del codice

- **TypeScript `strict`**, niente `any` (si usa `unknown` più validazione). Tipi condivisi in `src/types/`.
- **Validazione ai confini**: ogni input esterno (richieste HTTP, webhook, file, risposte di API terze) passa da uno schema zod.
- **ESLint + Prettier** con regole condivise; il codice non conforme non entra in `develop`.
- **Nomi**: file in kebab-case, componenti React in PascalCase, workflow e step con verbo (`create-review`, `sync-inventory-from-erp`).
- **Funzioni pure per le regole di business** (calcolo IVA, soglie di spedizione, totali di fattura), testabili senza database e riusabili fuori da Medusa.
- **Niente segreti nel codice**: solo variabili d'ambiente, con file `.env.template` documentati.
- **Commenti** solo per spiegare il perché, non il cosa.

### Test

| Livello | Strumento | Cosa copre |
| --- | --- | --- |
| Unit | Jest (`yarn test:unit`) | Funzioni pure, step dei workflow, service dei moduli |
| Integrazione | Jest HTTP (`yarn test:integration:http`) | Route API con database reale |
| End-to-end | Playwright | Percorsi critici: ricerca → prodotto → carrello → checkout → ordine; reso; login B2B e preventivo |
| Visual e accessibilità | Playwright + axe | Pagine principali su mobile e desktop |
| Performance | Lighthouse CI | Budget della tabella sopra sulle pagine chiave |

Regola: ogni bug corretto porta con sé il test che l'avrebbe trovato.

## 6. Flusso di lavoro e CI/CD

- **Git**: rami `main` (produzione) e `develop` (integrazione), feature branch `feat/<area>-<descrizione>`, pull request con revisione obbligatoria. Oggi il repository ha solo `master`: va rinominato in `main` e va creato `develop`.
- **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`).
- **CI su GitHub Actions** a ogni pull request: install, lint, typecheck, test unit e integrazione, build di backend e storefront. Sulle pull request verso `main` anche e2e e Lighthouse CI.
- **Ambienti**: locale (Docker Compose), staging (copia della produzione con dati di test e provider in sandbox), produzione.
- **Migrazioni** del database eseguite in pipeline prima dell'avvio della nuova versione, sempre retrocompatibili con la versione precedente.

## 7. Produzione: affidabilità, sicurezza, osservabilità

**Moduli infrastrutturali di Medusa da passare su Redis** (oggi in memoria in `medusa-config.ts`): cache, event bus, workflow engine e locking. Senza questo, eventi e workflow si perdono a ogni riavvio e non si può scalare su più istanze.

**Sicurezza**
- HTTPS ovunque; Admin su sottodominio dedicato, con accesso limitato se possibile.
- `JWT_SECRET` e `COOKIE_SECRET` lunghi e casuali (oggi `supersecret` di default).
- CORS ristretto ai domini reali; rate limiting su login, registrazione e checkout.
- Header di sicurezza (CSP, HSTS) nello storefront.
- Dati di carta mai sul nostro server: solo componenti del provider di pagamento (PCI SAQ A).
- Dipendenze controllate (Dependabot o Renovate) e aggiornamento periodico di Medusa.
- GDPR: consenso cookie, informativa, esportazione e cancellazione dei dati cliente.

**Osservabilità**
- Log strutturati (JSON) con ID di correlazione per richiesta.
- Tracciamento errori (es. Sentry) su backend e storefront.
- Metriche e tracing con OpenTelemetry, supportato da Medusa.
- Alert su: errori di pagamento, webhook falliti, workflow in errore, giacenze non sincronizzate.

**Dati**
- PostgreSQL gestito con backup automatici e point-in-time recovery; replica in standby quando arrivano i negozi fisici.
- Immagini su S3/R2 con CDN davanti.

## 8. Decisioni architetturali (ADR)

Ogni scelta che cambia questo documento si registra in `docs/adr/NNNN-titolo.md` con: contesto, decisione, alternative considerate, conseguenze. Le decisioni aperte di [09-rischi-decisioni.md](09-rischi-decisioni.md) diventano ADR quando vengono prese.

Prime ADR previste:

1. Aggiornamento di Medusa dalla 2.8.4 alla 2.22.x (necessario per il Translation Module).
2. Aggregatore di spedizioni (ShippyPro, Packlink, Sendcloud) o integrazione diretta dei corrieri.
3. Libreria i18n dello storefront.
4. Hosting di produzione.
5. Ruoli Admin: RBAC Enterprise, plugin o nessuno.
