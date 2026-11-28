# 02 – Fase 2: Analisi requisiti

I tre requisiti chiave (multistore, multilingua, accesso Admin con ruoli) sono realizzabili in Medusa, ma due richiedono decisioni: aggiornare Medusa dalla 2.8.4 dello starter e scegliere come gestire i permessi. Durata: 2 settimane.

## Multistore

Medusa non ha una funzione "multi-negozio" separata: un unico backend serve più negozi tramite sales channel. Ogni negozio (sito, dominio o canale B2C/B2B) ha:

- un **sales channel** con il proprio catalogo;
- una **publishable API key** collegata a quel canale, usata dal suo storefront ([fonte](https://docs.medusajs.com/user-guide/settings/developer/publishable-api-keys));
- i propri **magazzini** (stock location) e **regioni** (paesi, valuta, tasse).

Da decidere: quanti negozi, con quali domini, e se condividono catalogo e magazzino.

## Multilingua

Il Translation Module di Medusa è attivo di default e richiede Medusa 2.22.7 o successiva ([fonte](https://medusajs.com/blog/translations-generally-available), 16/11/2026). Traduce prodotti, varianti, categorie, collezioni, opzioni, spedizioni, regioni, aliquote, gruppi clienti e motivi di reso; si gestisce dall'Admin con un editor a griglia. I testi fissi dello storefront (menu, bottoni, checkout) si traducono in Next.js; pagine e banner in Payload CMS.

Da decidere: lingue al lancio (proposta: italiano + inglese).

## Accesso Admin e ruoli

L'Admin è su `/app` del backend (in locale http://localhost:9000/app). Senza il modulo RBAC tutti gli utenti Admin hanno accesso completo a tutto ([fonte](https://docs.medusajs.com/resources/enterprise/rbac/concepts)). Il RBAC nativo esiste dalla 2.22.3 ma richiede una licenza Enterprise ([fonte](https://github.com/medusajs/medusa/releases/tag/v2.22.3)).

| Opzione permessi | Pro | Contro |
| --- | --- | --- |
| RBAC Enterprise di Medusa | Ufficiale, supportato | Licenza a pagamento |
| Plugin della community (es. medusa-rbac) | Gratuito | Da verificare compatibilità e manutenzione |
| Nessun ruolo, pochi utenti fidati | Zero costi | Tutti vedono e modificano tutto |

In produzione l'Admin va su un sottodominio dedicato (es. admin.dominio.it) con HTTPS e, se possibile, accesso limitato a VPN o IP aziendali.

## Altri requisiti da raccogliere

| Area | Domanda per il business |
| --- | --- |
| Prodotti configurabili | Quali attributi (taglia, colore, materiale)? Quanti prodotti e varianti? |
| Bundle | Kit fissi o composti dal cliente? |
| B2B | Listini per azienda, preventivi, approvazioni, pagamento a fattura? |
| Resi e rimborsi | Politica resi, chi approva, rimborso automatico o manuale? |
| Pagamenti | Stripe, PayPal, bonifico, contrassegno? |
| Spedizioni | Corrieri, tariffe, ritiro in negozio? |
| Integrazioni | ERP, gestionale, fatturazione elettronica (SDI), corrieri? |
| Fiscale | Aliquote IVA, prezzi B2C IVA inclusa e B2B IVA esclusa? |

Deliverable: documento requisiti con priorità MoSCoW (Must, Should, Could, Won't).
