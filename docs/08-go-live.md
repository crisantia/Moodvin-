# 08 – Fase 8: Go-live e gestione

Il go-live si fa in un giorno feriale a basso traffico, con il team disponibile nelle 2 settimane successive per correggere subito i problemi.

## Checklist tecnica di produzione

- [ ] Cache, event bus, workflow engine e locking di Medusa su Redis (oggi in memoria)
- [ ] Database gestito con SSL e backup automatici
- [ ] File su AWS S3 o Cloudflare R2 (solo cambio variabili `S3_*`)
- [ ] Segreti robusti: `JWT_SECRET`, `COOKIE_SECRET`, chiavi API
- [ ] Dominio, HTTPS, Admin su sottodominio protetto
- [ ] Stripe e PayPal in modalità live
- [ ] Email transazionali con dominio verificato (SPF, DKIM)
- [ ] Monitoraggio errori (Sentry) e uptime
- [ ] Statistiche (GA4) con consenso cookie

## Dopo il go-live

| Attività | Frequenza |
| --- | --- |
| Controllo errori e ordini falliti | Giornaliera |
| Verifica backup | Settimanale |
| Aggiornamenti di sicurezza dipendenze | Mensile |
| Aggiornamento versione Medusa | Trimestrale, prima in staging |
| Revisione KPI (conversione, ordini, resi) | Mensile |
