# 00 – Sintesi

Costruiamo un e-commerce B2C + B2B, multistore e multilingua, su Medusa v2 + Next.js, con go-live stimato in 6-8 mesi da un team di 2-3 sviluppatori. L'ambiente di sviluppo locale è già funzionante (Medusa B2B Starter, Postgres, Redis, SeaweedFS, Meilisearch, Mailpit in Docker).

| Voce | Scelta |
| --- | --- |
| Commerce (backend + Admin) | Medusa v2, partendo dal B2B Starter |
| Storefront | Next.js + Tailwind |
| Contenuti (CMS) | Payload CMS |
| Dati e servizi | PostgreSQL, Redis, Meilisearch, storage S3 (SeaweedFS in locale, S3/R2 in produzione) |
| Pagamenti | Stripe + PayPal |
| Scartati | Magento (costi e manutenzione), sviluppo da zero (tempi), OpenSearch/RabbitMQ (non necessari all'avvio) |

Il piano segue 8 fasi: avvio, analisi requisiti, fattibilità tecnica, viabilità, pianificazione, esecuzione, test, go-live. Le stime di tempi e costi sono indicative e vanno confermate dopo l'analisi requisiti.
