# 04 – Fase 4: Viabilità economica e organizzativa

Il costo principale è il lavoro del team, non le licenze: Medusa, Next.js, Payload e Meilisearch sono open source. Le cifre vanno chiuse con preventivi reali alla fine di questa fase. Durata: 1 settimana, in parallelo alla Fase 3.

| Voce di costo | Tipo | Da preventivare |
| --- | --- | --- |
| Team di sviluppo (2-3 persone, 6-8 mesi) | Una tantum | Interni o fornitore esterno |
| Design UI/UX | Una tantum | Designer o agenzia |
| Hosting backend (container) | Mensile | AWS ECS, Railway, Render o VPS |
| Database e Redis gestiti | Mensile | AWS RDS + ElastiCache, Neon, Upstash |
| Storage file e CDN | Mensile | AWS S3 + CloudFront o Cloudflare R2 |
| Hosting storefront | Mensile | Vercel o AWS |
| Email transazionali | Mensile | Resend, SES |
| Commissioni pagamento | Per transazione | Stripe, PayPal |
| Licenza RBAC Enterprise (se scelta) | Annuale | Medusa |
| Manutenzione e aggiornamenti | Mensile | Ore di sviluppo |

## Alternative valutate

| Alternativa | Motivo dell'esclusione |
| --- | --- |
| Magento / Adobe Commerce | PHP, manutenzione pesante, sviluppatori rari e costosi, licenza Adobe cara |
| Sviluppo da zero | Mesi per rifare carrello, checkout, pagamenti, tasse |
| Shopify | Meno controllo su B2B complesso e personalizzazioni, costi per transazione |

## Criterio di decisione (go / no-go)

Si procede se: la Fase 3 non trova blocchi tecnici, il budget copre team e 12 mesi di infrastruttura, e il business ha nominato i referenti per catalogo e collaudo.
