import { QUOTE_MODULE } from "./src/modules/quote";
import { APPROVAL_MODULE } from "./src/modules/approval";
import { COMPANY_MODULE } from "./src/modules/company";
import { loadEnv, defineConfig, Modules } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

type ModuleDeclaration = { resolve: string; options?: Record<string, unknown> };

const modules: Record<string, ModuleDeclaration> = {
  [COMPANY_MODULE]: { resolve: "./modules/company" },
  [QUOTE_MODULE]: { resolve: "./modules/quote" },
  [APPROVAL_MODULE]: { resolve: "./modules/approval" },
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
              // Necessario per SeaweedFS/MinIO; su AWS S3 si può lasciare
              forcePathStyle: true,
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
