# 07 – Fase 7: Test e collaudo

Nessun rilascio in produzione senza test automatici verdi e collaudo firmato dal business. Il collaudo finale dura 2-3 settimane prima del go-live.

| Tipo di test | Cosa verifica | Chi | Quando |
| --- | --- | --- | --- |
| Unit test | Singole funzioni (prezzi, regole bundle) | Sviluppatori | Ogni Pull Request |
| Test di integrazione | API Medusa, moduli, workflow | Sviluppatori | Ogni Pull Request |
| Test end-to-end (Playwright) | Percorsi completi nel browser | Sviluppatori | Ogni rilascio in staging |
| Test di carico | Prestazioni con molti utenti | Sviluppatori | Prima del go-live |
| Test di sicurezza | Vulnerabilità, accessi Admin | Esterno o team | Prima del go-live |
| Collaudo utente (UAT) | Che il sito faccia ciò che serve al business | Referenti business | Ogni sprint + collaudo finale |

## Checklist di collaudo (UAT)

- [ ] Ordine B2C completo: ricerca, carrello, pagamento, email di conferma
- [ ] Ordine B2B: login azienda, listino dedicato, preventivo, approvazione
- [ ] Prodotto configurabile: scelta variante, prezzo e scorte corretti
- [ ] Bundle: composizione, prezzo, scarico magazzino
- [ ] Reso e rimborso dall'inizio alla fine
- [ ] Ogni negozio mostra solo il proprio catalogo
- [ ] Ogni lingua: prodotti, checkout ed email tradotti
- [ ] Utenti Admin: ciascuno vede solo ciò che gli compete
- [ ] Pagine legali, cookie banner, P.IVA nel footer
- [ ] Sito usabile da smartphone

## Criteri di go-live

- Zero difetti bloccanti e zero difetti gravi aperti
- Checklist UAT firmata dal committente
- Backup e ripristino provati almeno una volta
- Pagamenti provati in modalità reale con un ordine di prova
