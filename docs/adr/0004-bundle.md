# ADR 0004 – Bundle "Spesso comprati insieme" come modulo Medusa

- **Data:** 08/12/2026
- **Stato:** accettata · in sviluppo sul ramo `feat/cj-dropshipping`
- **Collegata a:** [ADR 0003](0003-cj-dropshipping.md) (prezzi e margini CJ)

## Contesto

- Vogliamo il riquadro **"Spesso comprati insieme"** come su Amazon: un prodotto principale più 1–4 prodotti abbinati, con uno **sconto sul bundle** se il cliente li compra tutti.
- Medusa v2 non ha bundle nativi (CLAUDE.md: "vanno implementati come modulo custom"). Le promozioni di Medusa non esprimono bene "questo gruppo di righe, aggiunto come bundle, nella quantità del bundle".
- Lo sconto deve stare **nel carrello e nell'ordine** (non solo nella grafica) e restare corretto quando il cliente cambia quantità, toglie una riga, applica un codice sconto o cambia paese.
- Prezzi: in EUR i prezzi del negozio sono **IVA inclusa**; lo storefront privati (B2C) li mostra lordi, quello aziende (B2B) netti (`lib/products/tax-display.ts`, `lib/checkout/totals.ts`).
- Prodotti CJ: lo sconto non deve mai portare un articolo sotto il **pavimento** = prezzo lordo minimo che copre costo atterrato, commissioni e margine minimo (`minimumGrossEur` in `utils/cj/pricing.ts`, regole globali e per categoria).
- Interruttore generale `bundles_enabled` nel modulo `storeSettings` (Impostazioni negozio).

### Come Medusa 2.23 ricalcola gli sconti (verificato nel codice di `@medusajs/core-flows` e `@medusajs/promotion`)

- Ogni modifica alle righe (aggiunta, quantità, rimozione, cambio regione) passa da `refreshCartItemsWorkflow` → `updateCartPromotionsWorkflow` → `refreshCartPromotionAdjustmentsWorkflow`.
- `promotionModule.computeActions` **rimuove tutte le rettifiche (adjustment) di riga che hanno un `code`** e le ricrea dalle promozioni: una nostra rettifica con un `code` verrebbe cancellata a ogni aggiornamento.
- Le rettifiche con **`code = null`** (rettifiche manuali) non vengono toccate; `completeCartWorkflow` le copia nell'ordine (`prepareAdjustmentsData` conserva `amount`, `description`, `is_tax_inclusive`; i `metadata` della rettifica no, quelli della riga sì) e `registerUsage` ignora i codici vuoti.
- `refreshCartItemsWorkflow` espone l'hook **`beforeRefreshingPaymentCollection`**, eseguito dopo prezzi, tasse e promozioni e prima del ricalcolo del pagamento (che rilegge i totali dal database). È il punto giusto per sistemare le nostre rettifiche, dentro il lock del carrello.

## Decisione

Modulo `bundle` + workflow + hook sul ricalcolo del carrello. **Scelta (a)**: rettifiche di riga nostre (`code` nullo), non promozioni automatiche.

| Problema | Soluzione | Dove |
| --- | --- | --- |
| Dati del bundle | Modulo `bundle`: `Bundle` (titolo, `active`, `discount_type` percentage/fixed, `discount_value`, `currency_code` per il fisso, `starts_at`/`ends_at`) e `BundleItem` (`product_id`, `variant_id` facoltativo, `quantity`, `position`, `is_main`) | `src/modules/bundle` |
| Legame con i prodotti | **Module link in sola lettura** `bundle_item.product_id → product`, `bundle_item.variant_id → product_variant` (nessuna tabella, nessuna foreign key tra moduli) | `src/links/bundle-item-*.ts` |
| Conti (totale, risparmio, sconto per riga) | **Funzioni pure** in centesimi interi: sconto ripartito in proporzione con il metodo dei resti maggiori (la somma delle righe è esatta), tetto per riga (pavimento CJ) con ridistribuzione sulle altre righe, proiezione lordo/netto | `src/utils/bundle/pricing.ts` |
| Regole (bundle valido, attivo, nelle date) | Funzioni pure, condivise da Admin, API e carrello | `src/utils/bundle/rules.ts` |
| Sconto nel carrello | Righe aggiunte con `metadata {bundle_id, bundle_group_id, bundle_item_id}`; **le rettifiche si ricalcolano sempre da zero** nell'hook `beforeRefreshingPaymentCollection` (pianificazione pura + differenza con quelle esistenti) | `src/utils/bundle/cart.ts`, `src/workflows/bundle/helpers/cart-adjustments.ts`; hook in `src/workflows/hooks/cart-margin-protection.ts` (Medusa ammette **un solo gestore per hook**: prima lo sconto bundle, poi la protezione margini) |
| Aggiunta al carrello | `POST /store/carts/:id/bundles` → workflow `add-bundle-to-cart`: controlla bundle e interruttore, poi `addToCartWorkflow` (che a sua volta lancia il ricalcolo e quindi l'hook). Compensazione: quella di `addToCartWorkflow` | `src/workflows/bundle` |
| Pavimento CJ | Riusa `loadPricingContext`, `resolveCategoryRule` e `minimumGrossEur` (stesse funzioni di "Prezzi e margini" e della protezione margini generale); nessun modulo concorrente | `src/utils/bundle/floors.ts` |
| Admin | Pagina "Bundle" (lista + cassetto crea/modifica con controllo pavimento dal vivo), widget nella pagina prodotto | `src/admin/routes/bundles`, `src/admin/widgets/product-bundles.tsx` |
| Storefront | `GET /store/bundles?product_id=&region_id=&country_code=` con prezzi già calcolati (lordo e netto); sezione "Spesso comprati insieme" nella pagina prodotto | `src/api/store/bundles`, `modules/products/components/bundles` |

### Regole dello sconto nel carrello

1. Un **gruppo** è l'insieme di righe con lo stesso `bundle_group_id` (uno per ogni "Aggiungi tutti").
2. Numero di **set completi** `k` = minimo, sugli articoli del bundle, di `floor(quantità riga / quantità articolo)`. Se una riga manca o scende sotto la quantità del bundle, `k = 0` e **lo sconto sparisce**. Se il cliente aumenta una sola riga, lo sconto resta su `k` set (non cresce).
3. Lo sconto vale per `k` set: percentuale del valore dei set, oppure importo fisso × `k` (solo nella valuta del bundle). La ripartizione tra le righe è proporzionale al valore, al centesimo.
4. **Tetto per riga**: la riga non scende sotto il pavimento CJ (convertito nella base IVA della riga) né sotto zero, tenendo conto anche degli sconti delle promozioni già applicati alla riga. Quello che non entra in una riga passa alle altre; se non c'è spazio, il risparmio si riduce.
5. Bundle disattivato, scaduto, cancellato o `bundles_enabled` spento → le rettifiche si tolgono al ricalcolo successivo.
6. La rettifica ha `code = null`, `is_tax_inclusive` uguale a quello della riga (gli importi sono nella stessa base del prezzo unitario), `description = "Bundle: <titolo>"`, `metadata {bundle_id, bundle_group_id}`. Medusa calcola da solo `discount_total` (lordo) e `discount_subtotal` (netto): lo storefront privati e aziende li mostra già correttamente.
7. Idempotenza: se le rettifiche desiderate coincidono con quelle presenti non si scrive nulla; altrimenti si cancellano quelle del bundle e si ricreano (compensazione: si ripristinano le precedenti).

### Perché non le promozioni automatiche (opzione b)

- Le regole di una promozione si applicano a **qualsiasi** riga che corrisponde, anche comprata da sola: non distinguono "aggiunto come bundle".
- Quantità per set, ripartizione al centesimo e tetto sul pavimento CJ per riga non sono esprimibili.
- Una promozione per bundle riempirebbe la lista promozioni dell'Admin e comparirebbe come "codice applicato" nel carrello.
- Le rettifiche manuali sono un percorso supportato da Medusa (codice nullo ignorato da `computeActions` e da `registerUsage`).

### Cumulabilità

Lo sconto bundle **si somma** ai codici promozionali (la promozione si calcola sul prezzo pieno, la rettifica bundle si aggiunge dopo). Il tetto per riga impedisce che la somma porti un prodotto CJ sotto il pavimento. La protezione margini generale delle promozioni è separata (stesse funzioni di `utils/cj/pricing.ts`).

### Storefront

- La sezione mostra il prodotto principale (sempre incluso) e gli abbinati con una casella ciascuno; ogni articolo usa una variante fissa: quella del bundle o, se il bundle indica solo il prodotto, la variante acquistabile più economica.
- **Lo sconto vale solo con tutti gli articoli selezionati**: con tutti spuntati si vedono prezzo del bundle, somma barrata e "Risparmi X €"; togliendo un abbinato il totale diventa la semplice somma e il pulsante aggiunge le righe senza sconto. Così lo storefront non rifà i conti: i totali arrivano dal server (stesse funzioni del carrello, pavimento compreso).
- Prezzi lordi per i privati, netti per le aziende (stessa logica di `displayPrice`).

## Conseguenze

- **Pro:** sconto vero nel carrello e nell'ordine, ricalcolato da zero a ogni modifica (niente sconti persi o doppi), conti puri e testati, nessuna modifica al core, pavimento CJ rispettato sempre.
- **Rettifiche nello storefront:** l'API store non restituisce `provider_id`/`metadata` delle rettifiche; lo storefront riconosce lo sconto bundle da `metadata.bundle_group_id` della riga e dalle rettifiche senza codice.
- **Contro:** l'hook è legato a `refreshCartItemsWorkflow` (da ricontrollare a ogni aggiornamento di Medusa: se l'hook cambia nome il typecheck fallisce); i `metadata` della rettifica non passano all'ordine (restano `description` e i `metadata` della riga).
- **Da fare dopo:** scelta della variante nel riquadro, bundle per collezione/categoria, statistiche di vendita dei bundle, importo fisso in più valute.
