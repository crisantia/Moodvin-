# Mettere online Zampilo su AWS (staging)

Guida passo passo per pubblicare il progetto su **un solo server AWS Lightsail** con Docker.
Risultato:

| Indirizzo | Cosa |
|---|---|
| https://staging.zampilo.com | negozio privati (B2C), protetto da password |
| https://b2b.staging.zampilo.com | negozio aziende (B2B), protetto da password |
| https://api.staging.zampilo.com/app | pannello Admin di Medusa |

Lo staging serve per provare: pagamenti solo in modalità test, nessun cliente vero,
invisibile ai motori di ricerca. L'apertura vera (zampilo.com) richiede partita IVA,
pagamenti live e condizioni di vendita (vedi "Apertura al pubblico" in fondo).

```
Hostinger (DNS) ──► IP fisso Lightsail ──► Caddy (HTTPS, password)
                                             ├─ storefront (Next.js)
                                             └─ medusa (API + Admin)
                                                  ├─ postgres · redis · meilisearch
                                                  └─ file ──► AWS S3
```

---

## 0. Prima di iniziare

- Account AWS con **MFA** e **budget** con avviso (es. 60 $/mese).
- Codice aggiornato su GitHub nel ramo `develop`.
- Dominio `zampilo.com` su Hostinger.

## 1. Server su Lightsail

1. Console AWS → cerca **Lightsail** → **Create instance**.
2. Regione: **Milano (eu-south-1)** o **Francoforte (eu-central-1)**.
3. Piattaforma **Linux/Unix** → **OS Only** → **Ubuntu 24.04 LTS**.
4. Piano: **4 GB RAM** (circa 24 $/mese) per lo staging, con lo swap del passo 4; **8 GB** (circa 44 $/mese)
   all'apertura al pubblico. Si cambia piano da uno snapshot in pochi minuti.
5. Nome: `zampilo-staging` → **Create instance**.
6. Nella scheda dell'istanza → **Networking**:
   - **Create static IP** e collegalo all'istanza (gratuito finché è collegato). Annota l'IP.
   - **IPv4 Firewall**: lascia SSH (22) e HTTP (80), **aggiungi HTTPS (443)**.

## 2. DNS su Hostinger

hPanel → **Domini** → `zampilo.com` → **DNS / Nameserver** → **Gestisci record DNS**.
Aggiungi (non toccare i record esistenti):

| Tipo | Nome | Punta a | TTL |
|---|---|---|---|
| A | `staging` | IP fisso | 3600 |
| A | `b2b.staging` | IP fisso | 3600 |
| A | `api.staging` | IP fisso | 3600 |

Controllo (dal tuo PC, dopo qualche minuto): `nslookup staging.zampilo.com` deve mostrare l'IP.

## 3. Bucket S3 per le immagini

1. Console AWS → **S3** → **Create bucket**, stessa regione del server, nome es. `zampilo-staging-media`.
2. **Object Ownership**: ACLs disabled. **Block Public Access**: togli la spunta da
   *Block all public access* (le immagini dei prodotti devono essere visibili) e conferma.
3. Bucket → **Permissions** → **Bucket policy**, incolla (cambia il nome del bucket):

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Sid": "PublicRead",
       "Effect": "Allow",
       "Principal": "*",
       "Action": "s3:GetObject",
       "Resource": "arn:aws:s3:::zampilo-staging-media/*"
     }]
   }
   ```

4. Utente solo per Medusa: **IAM** → **Users** → **Create user** `zampilo-medusa-s3` (senza accesso alla console)
   → **Attach policies directly** → **Create policy** (JSON):

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Effect": "Allow",
       "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject", "s3:ListBucket"],
       "Resource": ["arn:aws:s3:::zampilo-staging-media", "arn:aws:s3:::zampilo-staging-media/*"]
     }]
   }
   ```

5. Utente → **Security credentials** → **Create access key** (uso: *Application running outside AWS*).
   Copia **Access key ID** e **Secret access key**: vanno nel `.env` del server, mai su GitHub o in chat.

## 4. Preparare il server

Lightsail → istanza → **Connect using SSH** (si apre un terminale nel browser). Poi:

```bash
# Aggiornamenti e Docker
sudo apt update && sudo apt -y upgrade
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit
```

Riconnettiti (serve per il gruppo `docker`) e controlla: `docker compose version`.

### Swap (necessario con 4 GB di RAM)

La build di Next.js e Medusa supera i 4 GB per qualche minuto: 4 GB di swap su disco evitano che si fermi.

```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h   # deve mostrare "Swap: 4.0Gi"
```

### Accesso a GitHub (chiave solo lettura)

```bash
ssh-keygen -t ed25519 -C "zampilo-staging" -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub
```

Copia la riga stampata in GitHub → repository → **Settings** → **Deploy keys** → **Add deploy key**
(titolo `zampilo-staging`, **senza** "Allow write access"). Poi:

```bash
cat >> ~/.ssh/config <<'EOF'
Host github.com
  IdentityFile ~/.ssh/github_deploy
EOF
git clone -b develop git@github.com:crisantia/Moodvin-.git zampilo
cd zampilo/infrastructure/production
```

## 5. Variabili d'ambiente

```bash
cp .env.example .env
openssl rand -hex 32   # lancialo più volte: una per POSTGRES_PASSWORD, JWT_SECRET, COOKIE_SECRET, MEILI_MASTER_KEY, REVALIDATE_SECRET
docker run --rm caddy:2.10-alpine caddy hash-password --plaintext 'scegli-una-password'
nano .env
```

Compila tutto tranne `STORE_B2C_PUBLISHABLE_KEY` e `STORE_B2B_PUBLISHABLE_KEY` (arrivano al passo 7).
L'hash della password va tra apici singoli: `STAGING_PASSWORD_HASH='$2a$14$...'`.
Salva con `Ctrl+O`, `Invio`, esci con `Ctrl+X`.

## 6. Primo avvio

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f medusa
```

La prima volta la build richiede 5–10 minuti. Quando nei log compare che il server è in ascolto
sulla porta 9000, esci con `Ctrl+C`. Medusa ha applicato le migration e i dati iniziali.

Crea l'utente Admin:

```bash
docker compose -f docker-compose.prod.yml exec medusa medusa user -e TUA-EMAIL -p UNA-PASSWORD-FORTE
```

## 7. Configurazione del negozio e chiavi

Lo script `setup-store` (idempotente, si può rilanciare) imposta IVA per paese, prezzi IVA inclusa,
i canali **Zampilo B2C** e **Zampilo B2B** e stampa le due publishable key:

```bash
docker compose -f docker-compose.prod.yml exec medusa medusa exec ./src/scripts/setup-store.js
```

Copia le due righe `STORE_B2C_PUBLISHABLE_KEY=…` e `STORE_B2B_PUBLISHABLE_KEY=…` stampate alla fine
nel `.env` (con `nano .env`) e riavvia lo storefront:

```bash
docker compose -f docker-compose.prod.yml up -d storefront
```

Apri https://staging.zampilo.com: il browser chiede utente e password di staging.

## 8. Immagini su S3 (per caricare foto dall'Admin)

Senza S3 il sito funziona, ma le immagini caricate dall'Admin non si vedono.
Crea bucket e utente come al passo 3, compila nel `.env` `S3_BUCKET`, `S3_REGION`, `S3_FILE_URL`,
`S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` e riavvia Medusa:

```bash
docker compose -f docker-compose.prod.yml up -d medusa
```

## 9. Pagamenti di prova con Stripe

1. Registrati su https://stripe.com: l'account parte in **modalità test** (nessun soldo vero).
2. Dashboard → **Developers → API keys**: copia la *Secret key* (`sk_test_…`) in `STRIPE_API_KEY`
   e la *Publishable key* (`pk_test_…`) in `NEXT_PUBLIC_STRIPE_KEY` nel `.env`.
3. Dashboard → **Developers → Webhooks → Add endpoint**: URL `https://api.staging.zampilo.com/hooks/payment/stripe_stripe`,
   eventi `payment_intent.*`. Copia il *Signing secret* (`whsec_…`) in `STRIPE_WEBHOOK_SECRET`.
4. Ricostruisci (la chiave pubblica entra nel codice del negozio) e abilita Stripe nelle region:

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec medusa medusa exec ./src/scripts/setup-store.js
```

Prova un acquisto con la carta di test `4242 4242 4242 4242`, scadenza futura qualsiasi, CVC `123`.

## Aggiornare il sito (dopo ogni push su `develop`)

```bash
cd ~/zampilo && git pull
cd infrastructure/production
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec medusa medusa exec ./src/scripts/setup-store.js
```

Se nel server `docker` risponde *permission denied*, metti `sudo` davanti ai comandi `docker`
(il permesso del gruppo `docker` si applica dopo un riavvio del server: `sudo reboot`).

## Backup del database

```bash
docker compose -f docker-compose.prod.yml exec postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB" > /backups/zampilo-$(date +%F).dump'
```

I file finiscono in `infrastructure/production/backups/` sul server. Inoltre in Lightsail →
istanza → **Snapshots** attiva gli **snapshot automatici** giornalieri dell'intero server.

## Problemi comuni

| Sintomo | Causa probabile |
|---|---|
| Il browser non trova il sito | record DNS non ancora attivi, o porta 443 non aperta nel firewall Lightsail |
| Errore certificato HTTPS | DNS non punta ancora al server: Caddy riprova da solo, controlla `logs caddy` |
| Pagina 404 sul negozio | `STORE_*_HOSTS` diverso dall'indirizzo aperto, o chiave mancante: controlla `.env` |
| Immagini non visibili | bucket S3 non pubblico (passo 3.2–3.3) o `S3_FILE_URL` sbagliato |
| La build si ferma senza errori | memoria finita: controlla lo swap (`free -h`) o passa al piano da 8 GB |

Log di un servizio: `docker compose -f docker-compose.prod.yml logs -f NOME` (caddy, medusa, storefront…).

## Apertura al pubblico (più avanti)

1. Partita IVA, condizioni di vendita, privacy, resi; IVA configurata in Medusa.
2. Pagamenti Stripe/PayPal **live** (provider di pagamento da configurare nel backend).
3. Nel `.env`: `DOMAIN_SHOP=zampilo.com`, `DOMAIN_B2B=b2b.zampilo.com`, `DOMAIN_API=api.zampilo.com` e i record DNS.
4. Nel `Caddyfile`: togliere `import staging` (password e noindex).
5. Server separato per la produzione o passaggio a servizi gestiti (RDS, ElastiCache) quando il traffico cresce.

## 10. Dropshipping con CJdropshipping

Architettura e scelte: [docs/adr/0003-cj-dropshipping.md](../../docs/adr/0003-cj-dropshipping.md).

1. Sul sito di CJ: **API → Generate API Key**. Copiala in `CJ_API_KEY` nel `.env` (mai su GitHub o in chat).
   Lascia `CJ_SANDBOX=true` sullo staging: gli ordini su CJ sono simulati.
2. Riavvia Medusa: `docker compose -f docker-compose.prod.yml up -d medusa` (le tabelle si creano da sole).
3. Registra i webhook di CJ (una volta, con il sito online):

```bash
docker compose -f docker-compose.prod.yml exec -e CJ_WEBHOOK_BASE_URL=https://api.staging.zampilo.com \
  medusa medusa exec ./src/scripts/cj-register-webhooks.js
```

4. Admin → **CJdropshipping**: cerca un prodotto, **Importa** (nasce in bozza nei canali B2C e B2B), controlla prezzi e testi, pubblica.
5. Gli ordini con prodotti CJ partono verso CJ da soli; stato e tracking in Admin → **Ordini CJ**.

## 11. Prezzi e margini, saldi, impostazioni negozio e bundle (aggiornamento del 12/12/2026)

Una volta sola, dopo il primo `git pull` che contiene queste funzioni.

1. Nel `.env` del server:
   - `REVALIDATE_SECRET`: se è vuoto o vale `supersecret`, generane uno con `openssl rand -hex 32`.
     Serve sia al backend sia allo storefront: il negozio si aggiorna appena cambi prodotti,
     prezzi, promozioni o impostazioni.
   - `CJ_PRICE_MULTIPLIER`: se c'è, **toglilo** (o commentalo con `#`). Altrimenti sostituisce
     le fasce di prezzo con un solo moltiplicatore finché non salvi le regole nell'Admin.
2. Aggiorna e riavvia. Le nuove tabelle (prezzi CJ, storico prezzi, impostazioni, bundle)
   si creano da sole all'avvio di Medusa:

```bash
cd ~/zampilo && git pull
cd infrastructure/production
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f medusa     # attendi "Server is ready", poi Ctrl+C
```

3. Salva i prezzi di oggi come punto di partenza del «prezzo più basso degli ultimi 30 giorni»
   (obbligatorio per mostrare un prezzo barrato). Si può rilanciare: non crea doppioni.

```bash
docker compose -f docker-compose.prod.yml exec medusa medusa exec ./src/scripts/price-history-seed.js
```

4. Nell'Admin:
   - **Impostazioni negozio**: controlla gli interruttori (etichette offerta, codice sconto nel
     carrello a scomparsa, bundle, protezione del margine).
   - **CJdropshipping → Prezzi e margini**: salva le regole, poi **Calcola spedizioni** e
     **Applica regola** sui prodotti CJ.
   - Sconto B2B: impostalo nelle regole e usa **Riallinea B2B**. Vale per i clienti nel gruppo
     «Zampilo B2B» o nel gruppo di un'azienda.
5. Se i webhook CJ non sono ancora registrati, vedi il punto 3 della sezione 10.

## 12. Impostazioni CJ dall'Admin (chiave cifrata)

Architettura: [docs/adr/0005-impostazioni-configurabili.md](../../docs/adr/0005-impostazioni-configurabili.md).
Chiave API, sandbox, pagamento automatico, corriere, magazzino e richieste/s si cambiano in
Admin → **CJdropshipping → Impostazioni CJ**, senza riavviare. Le `CJ_*` del `.env` restano il
valore di riserva: senza nulla salvato nell'Admin tutto funziona come prima.

1. Genera la chiave di cifratura e mettila nel `.env` del server (una volta, **non cambiarla più**:
   i segreti salvati diventerebbero illeggibili e si tornerebbe a `CJ_API_KEY`):

```bash
openssl rand -base64 32        # copia il risultato in SETTINGS_ENCRYPTION_KEY=
nano .env
```

2. Aggiorna e riavvia (la tabella `config_entry` e la colonna nuova dei token CJ si creano da sole):

```bash
cd ~/zampilo && git pull
cd infrastructure/production
docker compose -f docker-compose.prod.yml up -d --build medusa
```

3. Admin → **Impostazioni CJ**: controlla le fonti (Admin / .env / predefinito), **Prova connessione**.
   Se vuoi la chiave solo nell'Admin: salvala lì, poi svuota `CJ_API_KEY` nel `.env` al prossimo riavvio.
4. Il backup del database contiene la chiave CJ **cifrata**: conserva `SETTINGS_ENCRYPTION_KEY`
   a parte (password manager), non insieme ai backup.


## 13. CMS Payload: home, banner e contenuti delle categorie

Architettura: [docs/adr/0006-cms-payload-home-e-banner.md](../../docs/adr/0006-cms-payload-home-e-banner.md).
Il pannello dei contenuti è un servizio a parte (`cms`) su `https://DOMAIN_CMS/admin`, con il suo
login. Le tabelle stanno nello schema `payload` dello stesso Postgres (i backup lo includono già),
le immagini nello stesso bucket S3 sotto `cms/`. Se il CMS è spento il negozio mostra la home predefinita.

1. **DNS:** aggiungi un record A `cms.staging` → IP del server (come gli altri, sezione 2).
2. **`.env` del server:**

```bash
openssl rand -hex 32           # copia il risultato in PAYLOAD_SECRET=
nano .env                      # aggiungi DOMAIN_CMS=cms.staging.zampilo.com e PAYLOAD_SECRET=...
```

3. **Aggiorna e avvia** (le tabelle del CMS si creano da sole al primo avvio):

```bash
cd ~/zampilo && git pull
cd infrastructure/production
nohup docker compose -f docker-compose.prod.yml up -d --build > build.log 2>&1 &
docker compose -f docker-compose.prod.yml logs -f cms   # attendi "Ready"
```

4. Apri `https://DOMAIN_CMS/admin` e crea il **primo utente** (diventa amministratore: scegli una
   password forte). Gli altri redattori si aggiungono da **Utenti** con ruolo "Redattore".
5. **Home iniziale** (stessi testi della home attuale, in 5 lingue), una volta sola:

```bash
docker compose -f docker-compose.prod.yml exec cms yarn seed
```

6. Modifica la home da **Contenuti → Pagine → Home** e premi **Pubblica**: il negozio si aggiorna
   in pochi secondi. Le bozze non sono mai visibili ai clienti.

Regole utili:
- **Negozi:** un contenuto solo per B2B prevale su quello per tutti i negozi (come gli ambiti di Magento).
- **Lingue:** i testi sono obbligatori solo in italiano; una lingua non tradotta mostra l'italiano.
- **Campagne:** ogni blocco ha "Visibile dal / fino al": si accende e si spegne da solo.
- **Categorie:** Contenuti → Contenuti categorie, handle come nell'URL (`/categories/<handle>`).
