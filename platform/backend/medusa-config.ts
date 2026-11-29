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
