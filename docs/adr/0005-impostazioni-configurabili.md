# ADR 0005 – Impostazioni configurabili dall'Admin (stile core_config_data)

- **Data:** 12/12/2026
- **Stato:** accettata
- **Collegata a:** [ADR 0003](0003-cj-dropshipping.md) (CJdropshipping)

## Contesto

- Le opzioni CJ (`CJ_API_KEY`, `CJ_SANDBOX`, `CJ_AUTO_PAY`, `CJ_LOGISTIC_NAME`, `CJ_FROM_COUNTRY`, `CJ_QPS`) arrivavano solo dalle variabili d'ambiente, lette all'avvio: ogni modifica richiedeva accesso al server e un riavvio.
- Esiste già il modulo `storeSettings`, ma è **una riga JSON di interruttori booleani** dello storefront (con normalizzazione dedicata): non ha ambiti, segreti né audit per campo.
- Altre integrazioni (pagamenti, CMS, multistore) avranno lo stesso bisogno: valori per negozio, segreti, precedenza sul `.env`.

## Decisione

Nuovo modulo **`appConfig`** (`src/modules/app-config`), fratello di `storeSettings` (che resta com'è), sul modello di `core_config_data` di Magento.

| Aspetto | Scelta |
| --- | --- |
| Dati | Tabella `config_entry`: `scope` (`default` \| `store`), `scope_id` (`"0"` per default, chiave del negozio per `store`), `path` (`area/campo`, es. `cj/api_key`), `value` (testo: JSON o segreto cifrato), `is_secret`, `updated_by`, `updated_at`. Indice univoco su (scope, scope_id, path). |
| Ambiti | `getValues(prefix, scope)`: i valori `store` sovrascrivono `default`. Oggi CJ usa solo `default`; l'ambito `store` è pronto per il multistore. |
| Segreti | AES-256-GCM (`utils/config/secret-crypto.ts`), chiave da `SETTINGS_ENCRYPTION_KEY` (32 byte, base64 o hex: `openssl rand -base64 32`), IV casuale per valore, **il path come AAD** (un valore copiato su un altro path non si decifra). Senza chiave: salvare un segreto fallisce con un errore chiaro; leggere ignora il segreto e si usa il `.env`. L'API non restituisce mai un segreto: solo `{ set, last4, source }`. |
| Precedenza | Admin > variabile d'ambiente > predefinito del codice, **campo per campo** (`resolveCjSettings`, funzione pura). Un valore salvato non valido viene ignorato con avviso. Senza nulla salvato il comportamento è identico a prima. |
| Scritture | Workflow `update-cj-settings`: `save-config-values` (generico, compensazione = ripristino dello snapshot grezzo: valore cifrato, autore o assenza della riga) → `invalidate-cj-settings` → evento `cj-settings.updated` (`{ changed, actor_id }`, mai valori). |
| Lettura a runtime | Il modulo CJ dichiara `dependencies: [appConfig]` in `medusa-config.ts` (meccanismo ufficiale di Medusa per risolvere un altro modulo nel container del modulo) e legge le impostazioni a ogni uso, con cache in memoria di **30 s** invalidata subito sull'istanza che salva. `getOptions()`, `isConfigured()` e `getClient()` sono ora asincroni. |
| Client e token CJ | Il client si ricrea quando cambiano chiave, sandbox o qps. Il token CJ in `cj_token` è legato all'**impronta sha256 della chiave** (`key_fingerprint`, mai la chiave): con una chiave nuova si chiede un token nuovo in una riga separata, così le istanze che usano ancora la vecchia chiave per qualche secondo non sovrascrivono quello nuovo. Le righe precedenti (senza impronta) valgono solo per la chiave del `.env` e la adottano al primo salvataggio. |
| Admin | `GET/POST /admin/cj/settings`, `POST /admin/cj/settings/test-connection` (solo token di accesso: nessun punto di quota, nessun ordine). Pagina **CJdropshipping → Impostazioni CJ**, pensata per il telefono: fonte per campo, chiave mascherata con "Sostituisci chiave", conferma esplicita per pagamento automatico e per uscire dalla sandbox, banner "ordini reali". |

## Alternative scartate

- **Estendere `storeSettings`**: avrebbe mescolato flag pubblici dello storefront (esposti in `GET /store/store-settings`) con segreti e opzioni server, e richiesto di cambiare il formato di una riga JSON già in uso.
- **Tabella dentro il modulo CJ** (come `cj_pricing_settings`): veloce ma da rifare per ogni integrazione; niente ambiti per negozio.
- **Segreti in un vault esterno** (AWS Secrets Manager…): più sicuro ma un servizio in più; la cifratura applicativa con chiave fuori dal database copre il rischio principale (dump/backup del database).

## Conseguenze

- In produzione serve `SETTINGS_ENCRYPTION_KEY` (docker-compose.prod.yml, `.env.example`, README di produzione §12). **Non va cambiata**: i segreti salvati diventerebbero illeggibili (si torna al `.env`, con avviso nell'Admin). La rotazione della chiave richiederà uno script di ricifratura (non ancora presente).
- Con più istanze (server + worker) un salvataggio diventa effettivo sulle altre entro 30 s. L'evento `cj-settings.updated` non basta per invalidarle tutte (con Redis un evento va a un solo subscriber).
- Accendere `auto_pay` o spegnere `sandbox` dall'Admin muove soldi veri: la conferma nell'interfaccia è obbligatoria e l'autore resta in `updated_by`.
- La verifica della connessione non restituisce la quota (il token CJ non la contiene): si vede nella dashboard CJ.
- Nuove integrazioni: definire i campi e lo schema zod in `src/utils/<area>/settings.ts`, salvare con `saveConfigValuesStep` sotto `<area>/…`.
