import { QUOTE_MODULE } from "./src/modules/quote";
import { APPROVAL_MODULE } from "./src/modules/approval";
import { COMPANY_MODULE } from "./src/modules/company";
import { CJ_DROPSHIPPING_MODULE } from "./src/modules/cj-dropshipping";
import { PRICE_HISTORY_MODULE } from "./src/modules/price-history";
import { STORE_SETTINGS_MODULE } from "./src/modules/store-settings";
import { BUNDLE_MODULE } from "./src/modules/bundle";
import { APP_CONFIG_MODULE } from "./src/modules/app-config";
import { cjSettingsFromEnv } from "./src/utils/cj/settings";
import { stripeProviderOptionsFromEnv } from "./src/utils/stripe/settings";
import { loadEnv, defineConfig, Modules } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

type ModuleDeclaration = { resolve: string; options?: Record<string, unknown>; dependencies?: string[] };

const modules: Record<string, ModuleDeclaration> = {
  [COMPANY_MODULE]: { resolve: "./modules/company" },
  [QUOTE_MODULE]: { resolve: "./modules/quote" },
  [APPROVAL_MODULE]: { resolve: "./modules/approval" },
  // Storico prezzi per la direttiva Omnibus (prezzo più basso dei 30 giorni precedenti uno sconto).
  [PRICE_HISTORY_MODULE]: { resolve: "./modules/price-history" },
  // Interruttori del negozio gestiti dall'Admin (Impostazioni negozio).
  [STORE_SETTINGS_MODULE]: { resolve: "./modules/store-settings" },
  // Bundle "Spesso comprati insieme" (docs/adr/0004-bundle.md).
  [BUNDLE_MODULE]: { resolve: "./modules/bundle" },
  // Impostazioni modificabili dall'Admin con ambito, stile core_config_data di Magento
  // (docs/adr/0005-impostazioni-configurabili.md). I segreti si cifrano con
  // SETTINGS_ENCRYPTION_KEY (openssl rand -base64 32); senza, non si possono salvare.
  [APP_CONFIG_MODULE]: {
    resolve: "./modules/app-config",
    options: { encryptionKey: process.env.SETTINGS_ENCRYPTION_KEY },
  },
  // Dropshipping CJ (docs/adr/0003-cj-dropshipping.md). Sempre registrato perché i
  // module link lo richiedono; senza chiave API job e subscriber non fanno nulla.
  // Le opzioni sono il livello ".env": i valori salvati in Admin → Impostazioni CJ
  // (modulo appConfig) hanno la precedenza e valgono senza riavviare.
  [CJ_DROPSHIPPING_MODULE]: {
    resolve: "./modules/cj-dropshipping",
    options: cjSettingsFromEnv(process.env),
    dependencies: [APP_CONFIG_MODULE],
  },
};

// File storage S3: SeaweedFS in locale, AWS S3 / Cloudflare R2 in produzione.
// Se S3_BUCKET non è impostato, Medusa usa il salvataggio locale di default.
if (process.env.S3_BUCKET) {
  modules[Modules.FILE] = {
    resolve: "@medusajs/medusa/file",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/file-s3",
          id: "s3",
          options: {
            file_url: process.env.S3_FILE_URL,
            access_key_id: process.env.S3_ACCESS_KEY_ID,
            secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
            region: process.env.S3_REGION,
            bucket: process.env.S3_BUCKET,
            endpoint: process.env.S3_ENDPOINT,
            additional_client_config: {
              // Necessario per SeaweedFS/MinIO (S3_ENDPOINT impostato); su AWS S3 no.
              forcePathStyle: !!process.env.S3_ENDPOINT,
            },
          },
        },
      ],
    },
  };
}

// Ricerca (docs/adr/0002-motore-di-ricerca.md): se MEILISEARCH_HOST è impostato,
// Meilisearch diventa il motore del modulo Search; altrimenti resta Postgres FTS,
// il default di Medusa self-hosted. Postgres resta registrato come fa Medusa:
// così, cambiando motore, `db:migrate` può eliminare gli indici del motore precedente.
if (process.env.MEILISEARCH_HOST) {
  modules[Modules.SEARCH] = {
    resolve: "@medusajs/medusa/search",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/search-postgres",
          id: "postgres",
          options: { engine: "native" },
        },
        {
          resolve: "@luluhoc/medusa-search-meilisearch/providers/meilisearch",
          id: "meilisearch",
          options: {
            config: {
              host: process.env.MEILISEARCH_HOST,
              apiKey: process.env.MEILISEARCH_API_KEY,
            },
          },
        },
      ],
      default_provider: "meilisearch",
    },
  };
}

// Pagamenti (docs/adr/0007-stripe-configurabile-da-admin.md): Stripe è sempre
// registrato, anche senza chiavi, così si può attivare sulle regioni. Le chiavi si
// impostano da Admin → Impostazioni → Stripe (cifrate, valgono senza riavvio) o con
// STRIPE_* qui sotto (livello ".env": l'Admin ha la precedenza, campo per campo).
// Senza chiave segreta le operazioni Stripe falliscono con un errore chiaro e lo
// storefront non offre Stripe (GET /store/payment-config → stripe.enabled = false).
// Il provider estende quello ufficiale con gli stessi identificatori e id "stripe":
// id pp_stripe_stripe e webhook https://<api>/hooks/payment/stripe_stripe invariati.
// automaticPaymentMethods: Stripe mostra nel Payment Element i metodi attivi nella
// sua dashboard (carta, Klarna, Apple/Google Pay…); STRIPE_AUTOMATIC_PAYMENT_METHODS=false
// per la sola carta. Il provider di sistema (pagamento manuale) resta sempre attivo.
modules[Modules.PAYMENT] = {
  resolve: "@medusajs/medusa/payment",
  // appConfig nel container del modulo Payment: il provider legge lì le impostazioni.
  dependencies: [APP_CONFIG_MODULE],
  options: {
    providers: [
      {
        resolve: "./src/modules/stripe-configurable",
        id: "stripe",
        options: stripeProviderOptionsFromEnv(process.env),
      },
    ],
  },
};

// Produzione: cache, eventi, workflow e lock su Redis (CLAUDE.md, "da passare a
// Redis prima della produzione"). In sviluppo restano i default in memoria di
// Medusa, così il locale non cambia.
const redisUrl = process.env.REDIS_URL;
if (process.env.NODE_ENV === "production" && redisUrl) {
  modules[Modules.CACHE] = { resolve: "@medusajs/medusa/cache-redis", options: { redisUrl } };
  modules[Modules.EVENT_BUS] = { resolve: "@medusajs/medusa/event-bus-redis", options: { redisUrl } };
  modules[Modules.WORKFLOW_ENGINE] = {
    resolve: "@medusajs/medusa/workflow-engine-redis",
    options: { redis: { redisUrl } },
  };
  modules[Modules.LOCKING] = {
    resolve: "@medusajs/medusa/locking",
    options: {
      providers: [
        { resolve: "@medusajs/medusa/locking-redis", id: "locking-redis", is_default: true, options: { redisUrl } },
      ],
    },
  };
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    // SSL verso Postgres: disattivato in locale (DATABASE_SSL=false),
    // attivo di default in produzione (RDS, Neon, Supabase...).
    databaseDriverOptions:
      process.env.DATABASE_SSL === "false"
        ? { connection: { ssl: false } }
        : { connection: { ssl: { rejectUnauthorized: false } } },
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      // Nessun valore di default dalla 2.16: in produzione Medusa non parte senza.
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  modules,
});
