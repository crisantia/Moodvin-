# 03 – Fase 3: Fattibilità tecnica

Il progetto è tecnicamente fattibile: il cuore del commercio è già in Medusa, mentre bundle personalizzabili, integrazioni e contenuti vanno sviluppati o aggiunti. Durata: 1 settimana, con una prova pratica (proof of concept) sui punti incerti.

| Requisito | Copertura | Lavoro necessario |
| --- | --- | --- |
| Prodotti configurabili (varianti) | Nativo | Configurazione |
| Resi, rimborsi, cambi | Nativo | Configurazione e test del flusso |
| Multistore (sales channel) | Nativo | Configurazione per negozio |
| Multilingua contenuti commerce | Nativo da 2.22.7 | Aggiornamento Medusa + traduzioni |
| B2B (aziende, preventivi, approvazioni) | B2B Starter | Adattamento ai processi aziendali |
| Listini e prezzi per quantità | Nativo (price list) | Configurazione |
| Kit fissi | Nativo (inventory kit) | Configurazione |
| Bundle composti dal cliente | Non nativo | Modulo personalizzato |
| Ruoli Admin | Enterprise o plugin | Decisione + integrazione |
| Ricerca con filtri | Esterno (Meilisearch) | Integrazione |
| Pagine, banner, blog | Esterno (Payload CMS) | Integrazione |
| ERP, gestionale, SDI, corrieri | Non nativo | Sviluppo per ogni integrazione |

## Proof of concept da fare in questa fase

- [ ] Aggiornare lo starter da Medusa 2.8.4 a 2.22.7 o successiva e verificare che i moduli B2B funzionino
- [ ] Creare 2 sales channel con 2 storefront di prova
- [ ] Tradurre un prodotto in inglese e mostrarlo nello storefront
- [ ] Prototipo del modulo bundle
- [ ] Verificare l'API dell'ERP o gestionale aziendale

## Rischi tecnici

- L'aggiornamento di versione può rompere parti dello starter B2B.
- Le integrazioni con sistemi esterni sono la parte più difficile da stimare.
- Medusa cambia spesso versione: serve un piano di aggiornamento periodico.
