# 09 – Rischi, decisioni aperte e prossimi passi

## Rischi

| Rischio | Impatto | Mitigazione |
| --- | --- | --- |
| Integrazioni ERP o gestionale più complesse del previsto | Ritardo go-live | Analisi API in Fase 3, integrazione in fasi successive |
| Aggiornamento Medusa rompe lo starter B2B | Ritardo iniziale | Proof of concept in Fase 3 |
| Requisiti che cambiano durante lo sviluppo | Costi e tempi | Backlog con priorità, modifiche solo a inizio sprint |
| Referenti business poco disponibili per il collaudo | Qualità, ritardo | Nominare referenti in Fase 1, demo a ogni sprint |
| Nessun controllo dei ruoli Admin | Errori o accessi impropri | Decidere RBAC in Fase 2 |

## Decisioni aperte

- [ ] Quanti negozi e con quali domini
- [ ] Lingue al lancio
- [ ] Ruoli Admin: Enterprise, plugin o nessuno
- [ ] Bundle: kit fissi o composti dal cliente
- [ ] Hosting: AWS o servizi gestiti (Vercel, Railway, Neon)
- [ ] Team interno o fornitore esterno

## Prossimi passi

- [x] Creare il repository git con i rami `master` e `develop`
- [ ] Nominare sponsor, product owner e referenti business
- [ ] Workshop requisiti con il business (Fase 2)
- [ ] Proof of concept: aggiornamento Medusa a 2.22.7+ e 2 sales channel

## Fonti

- [Medusa – Translations generally available](https://medusajs.com/blog/translations-generally-available)
- [Medusa – RBAC Concepts](https://docs.medusajs.com/resources/enterprise/rbac/concepts)
- [Medusa v2.22.3 release notes](https://github.com/medusajs/medusa/releases/tag/v2.22.3)
- [Medusa – Publishable API Keys](https://docs.medusajs.com/user-guide/settings/developer/publishable-api-keys)
