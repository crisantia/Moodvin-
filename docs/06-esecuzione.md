# 06 – Fase 6: Esecuzione

Si lavora in sprint di 2 settimane: ogni funzione passa da un ramo git, una revisione e lo staging prima di arrivare in produzione.

## Flusso di sviluppo

1. Ogni attività è un ticket nella board, con criteri di accettazione.
2. Lo sviluppatore crea un ramo `feature/<nome>` da `develop`.
3. Sviluppa e prova in locale con Docker.
4. Apre una Pull Request: la CI esegue lint, test e build.
5. Un collega revisiona il codice.
6. Merge su `develop` e rilascio automatico in **staging**.
7. Il referente business collauda in staging.
8. Merge su `master` e rilascio in **produzione**.

## Ambienti

| Ambiente | A cosa serve | Dati |
| --- | --- | --- |
| Locale (Docker) | Sviluppo | Dati demo |
| Staging | Collaudo business, demo | Copia anonimizzata o dati di prova |
| Produzione | Clienti reali | Dati reali, backup giornalieri |

## Cerimonie di sprint

- Pianificazione a inizio sprint (1 ora)
- Aggiornamento giornaliero (15 minuti)
- Demo al business a fine sprint (1 ora)
- Retrospettiva (30 minuti)

## Definizione di fatto

Una funzione è finita quando:

- [ ] il codice è revisionato e su `develop`
- [ ] i test automatici passano
- [ ] è tradotta nelle lingue previste
- [ ] il referente business l'ha approvata in staging
- [ ] README e CLAUDE.md sono aggiornati se serve
