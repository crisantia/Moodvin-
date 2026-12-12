# ADR 0003 – Dropshipping con CJdropshipping come modulo Medusa

- **Data:** 08/12/2026
- **Stato:** accettata · in sviluppo sul ramo `feat/cj-dropshipping`
- **Collegata a:** [ADR 0001](0001-base-b2b-starter-2-23.md), [ADR 0002](0002-motore-di-ricerca.md)

## Contesto

- Vogliamo vendere anche prodotti **CJdropshipping**: CJ spedisce direttamente al cliente, noi incassiamo il prezzo di vendita e paghiamo a CJ costo + spedizione.
- Medusa non ha un'integrazione ufficiale con CJ. CJ espone l'**API 2.0** (`https://developers.cjdropshipping.com/api2.0/v1`), verificata il 08/12/2026:
  - **autenticazione**: `POST /authentication/getAccessToken` con `apiKey`; access token e refresh token validi 180 giorni; header `CJ-Access-Token`;
  - **limiti**: 1 richiesta/s sul piano gratuito (fino a 6/s sui livelli alti); **quota a punti** di 50.000/giorno (ogni lettura prodotto/giacenza costa 10 punti, una ricerca 50);
  - **prodotti** `GET /product/listV2`, `/product/query`, `/product/stock/queryByVid`;
  - **ordini** `POST /shopping/order/createOrderV2`: `orderNumber` univoco (duplicato → errore 1603003), `payType` 2 = saldo CJ, 3 = solo creazione; `isSandbox=1` per ordini simulati;
  - **logistica** `POST /logistic/freightCalculate`, `GET /logistic/trackInfo`;
  - **webhook** firmati: header `sign` = Base64(HMAC-SHA256(openId, corpo grezzo)); CJ non ripete gli invii falliti e disattiva l'argomento sotto l'80% di successo.
- Regole del progetto (CLAUDE.md): entità in un modulo, logica nei workflow con compensazione, relazioni tra moduli solo con module link, validazione zod nelle rotte.

## Decisione

Un modulo `cj-dropshipping` più workflow, job, subscriber e rotte, con questi pattern:

| Problema | Pattern | Dove |
| --- | --- | --- |
| Parlare con l'API CJ in modo tipizzato | **Adapter / Gateway**: `CjClient` nasconde busta di risposta, token, errori | `src/modules/cj-dropshipping/lib/client.ts` |
| Limite di 1 richiesta/s | **Rate limiter** a intervallo minimo per processo (`CJ_QPS`) | `lib/rate-limiter.ts` |
| Errori temporanei (429, "system busy", rete) | **Retry con backoff esponenziale + jitter**, errori tipizzati (`CjApiError`: `retryable`, `isAuth`, `isQuotaExhausted`) | `lib/client.ts`, `lib/errors.ts` |
| Token valido 180 giorni, più istanze del server | **Repository**: token nel database del modulo, condiviso; rinnovo single-flight | `CjToken`, `service.ts` |
| Prezzo di vendita | **Strategy**: regola di prezzo come dato (moltiplicatore, margine minimo IVA esclusa, cambio USD→EUR, finale .99) | `src/utils/cj/pricing.ts` |
| Prodotto/ordine CJ ↔ Medusa | **Mapper** puri e testati senza rete | `src/utils/cj/product-mapper.ts`, `order-mapper.ts` |
| Atomicità di import e ordini | **Workflow + Saga**: ogni step che scrive ha la compensazione | `src/workflows/cj/` |
| Mai lo stesso ordine due volte | **Idempotenza**: `orderNumber` = id ordine Medusa (vincolo unico in `cj_order` e su CJ); import idempotente per `cj_pid` | modelli `CjOrder`, `CjProduct` |
| Webhook duplicati o falsi | Firma HMAC verificata in tempo costante + **deduplica** per `messageId` (`cj_webhook_event` unico); risposta 200 immediata, lavoro **asincrono** con evento + subscriber | `src/api/hooks/cj`, `src/utils/cj/webhook.ts` |
| Volumi grandi | **Job a lotti** (giacenze più vecchie prima, stop alla quota), ordini a lotti da 100 | `src/jobs/` |
| Relazioni tra moduli | **Module link**: variante ↔ `cj_variant`, ordine ↔ `cj_order` | `src/links/cj-*.ts` |

### Flussi

1. **Import**: Admin → cerca nel catalogo CJ → "Importa" (scelta di categoria, collezione e stato) → workflow `import-cj-product`: legge da CJ prodotto e giacenze, calcola i prezzi, sceglie la categoria (quella indicata, altrimenti la più simile alla categoria CJ con `utils/cj/category-match.ts`; nessuna se non è abbastanza simile), crea il prodotto nei canali B2C e B2B, salva le varianti CJ, collega le varianti, imposta le giacenze. Se un passo fallisce, quelli fatti si annullano. Reimportare un prodotto già presente con categoria o collezione le aggiorna.
2. **Giacenze e costi**: job ogni 6 ore, a lotti, finché la quota giornaliera lo consente.
3. **Ordine**: evento `order.placed` → workflow `place-cj-order` (solo le righe CJ; ordini misti supportati). Se fallisce, l'ordine del cliente resta valido: il `cj_order` va in `failed` con l'errore e si riprova (job o pulsante "Riprova").
4. **Spedizione**: job ogni 2 ore + webhook CJ → stato e tracking → fulfillment e spedizione Medusa con il numero di tracking (una sola volta).

### Protezione del margine

**Problema.** In Medusa listini saldi, promozioni automatiche (es. 3x2, -10%) e codici sconto si sommano senza esclusività: sui prodotti CJ con 4–5 € di margine la somma può portare sotto costo.

**Pavimento.** Per ogni variante CJ il prezzo minimo per pezzo, IVA inclusa, è quello di `minimumGrossEur` (costo atterrato con spedizione + margine minimo, al netto di IVA e commissioni), con la regola di categoria se esiste, arrotondato per eccesso al centesimo. Funzioni pure in `src/utils/cj/margin-floor.ts` (testate): `floorUnitGrossEur` (con l'aliquota effettiva della riga: in reverse charge B2B il pavimento scende), `capLineDiscount` (sconto massimo ammesso e eccedenza, righe lorde o nette, rettifiche IVA inclusa/esclusa, riduzione proporzionale tra più codici), `worstCaseUnitPrice` (stima per gli avvisi: percentuale, importo fisso, buy-get).

**Nel carrello** (solo con l'interruttore `margin_protection` attivo, predefinito sì): vincolo `unit_price × qty − sconti ≥ pavimento × qty` sulle righe CJ. Si riducono le `line_item_adjustments` e si annota la riga con `metadata.margin_capped` (pavimento, sconto massimo, sconto originale, codici). Non blocca mai il checkout: in caso di errore il carrello resta com'è e si scrive un avviso nel log.

- **Punto di estensione:** hook `beforeRefreshingPaymentCollection` di `refreshCartItemsWorkflow` (`src/workflows/hooks/cart-margin-protection.ts`, condiviso con i bundle: Medusa ammette un solo gestore per hook). Gira dopo `updateCartPromotionsWorkflow` (rettifiche già calcolate e salvate, anche il ricalcolo dopo la spedizione), dentro il lock del carrello e prima dell'aggiornamento della payment collection, quindi il cliente paga il totale limitato. Copre aggiunta/modifica/rimozione righe, `updateCart` (i codici sconto dello storefront), metodo di spedizione, trasferimento cliente. Gli hook di `updateCartPromotionsWorkflow` (`validate`, `setPromotionContext`) girano prima del calcolo e non servono; quello di `refreshPaymentCollectionForCartWorkflow` gira dopo la lettura del totale (importo del pagamento sbagliato).
- **Rotta `POST/DELETE /store/carts/:id/promotions`:** ricalcola con `updateCartPromotionsWorkflow` senza passare dall'hook. Un middleware (`src/api/store/carts/margin-protection.ts`) lancia `capCartMarginWorkflow` (lock → limite → payment collection → sblocco) prima di inviare la risposta e, se ha limitato, rilegge il carrello con gli stessi campi.
- **Idempotenza:** Medusa cancella e ricrea le rettifiche delle promozioni a ogni ricalcolo; il limite si riapplica sempre al valore pieno e su rettifiche già limitate non scrive nulla.
- **Prezzi dei listini sotto il pavimento:** il carrello **non** alza il prezzo unitario (scelta b). Il prezzo che il cliente ha visto in vetrina e nell'avviso Omnibus deve essere quello che paga; alzarlo in silenzio sarebbe una pratica scorretta e verrebbe comunque ricalcolato dal listino a ogni aggiornamento forzato. Su quelle righe però nessuna promozione aggiunge altro sconto (sconto ammesso = 0) e l'Admin lo segnala.

**Avvisi nell'Admin** (rotta `GET /admin/cj/margin-check?price_list_id=…|promotion_id=…`): widget nella pagina del listino (varianti CJ con prezzo del listino sotto il pavimento, anche per listini in bozza, prima di attivarli) e nella pagina della promozione (prezzo per pezzo nel caso peggiore, compreso il prezzo saldi attivo più basso, per i prodotti CJ coinvolti dalle regole). La stima considera una promozione alla volta: altre promozioni cumulabili possono scontare ancora, ma nel carrello il limite vale sulla somma.

**Limiti noti:** un carrello creato già con articoli (`POST /store/carts` con `items`) viene limitato al primo aggiornamento successivo (lo storefront crea il carrello vuoto); le commissioni fisse del pagamento sono contate per pezzo (scelta prudente).

### Sicurezza e configurazione

- Variabili: `CJ_API_KEY` (segreta, solo nel `.env`), `CJ_QPS`, `CJ_SANDBOX`, `CJ_AUTO_PAY`, `CJ_LOGISTIC_NAME`, `CJ_FROM_COUNTRY`, `CJ_PRICE_*`, `CJ_USD_TO_EUR`.
- **`CJ_SANDBOX` è attivo per impostazione predefinita**: gli ordini veri partono solo con `CJ_SANDBOX=false`, scelta esplicita.
- **`CJ_AUTO_PAY` è spento per impostazione predefinita**: gli ordini si creano su CJ e si pagano a mano finché non si decide di pagare dal saldo in automatico.
- Senza `CJ_API_KEY` il modulo resta registrato (lo richiedono i module link) ma job, subscriber e rotte non fanno nulla.

## Conseguenze

- **Pro:** integrazione tutta nostra, testata (mapper, prezzi, client, firma), atomica e idempotente; nessun costo di plugin; si estende ad altri fornitori con lo stesso schema (un modulo per fornitore, stessi workflow).
- **Contro:** manutenzione se CJ cambia l'API (client isolato in un file); il rate limiter è per processo, con più istanze `CJ_QPS` va diviso tra loro (oppure un limitatore su Redis).
- **Da fare dopo:** costi di spedizione CJ calcolati al checkout (fulfillment provider), scelta automatica del magazzino UE/CN, aggiornamento costi tramite webhook prodotto, limitatore su Redis per più istanze.

## Obblighi da ricordare (non tecnici)

Il venditore per la legge è Zampilo: diritto di recesso di 14 giorni, garanzia, IVA (OSS per l'UE), responsabile UE e marcatura CE per i prodotti che la richiedono (regolamento GPSR), tempi di consegna dichiarati. Preferire i magazzini europei di CJ per tempi brevi e niente dogana al cliente.
