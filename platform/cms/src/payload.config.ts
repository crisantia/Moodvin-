import path from "node:path"
import { fileURLToPath } from "node:url"
import { postgresAdapter } from "@payloadcms/db-postgres"
import { lexicalEditor } from "@payloadcms/richtext-lexical"
import { s3Storage } from "@payloadcms/storage-s3"
import { it } from "@payloadcms/translations/languages/it"
import { buildConfig } from "payload"
import sharp from "sharp"
import { CategoryContent } from "./collections/CategoryContent"
import { Media } from "./collections/Media"
import { Pages } from "./collections/Pages"
import { Users } from "./collections/Users"
import { DEFAULT_LOCALE, LOCALE_LABELS, LOCALES } from "./lib/constants"
import { migrations } from "./migrations"
import { publicFileUrl } from "./lib/storage"

const dirname = path.dirname(fileURLToPath(import.meta.url))

const required = (name: string) => {
  const value = process.env[name]
  if (!value) throw new Error(`Variabile d'ambiente mancante: ${name} (vedi platform/cms/.env.template)`)
  return value
}

const s3Bucket = process.env.S3_BUCKET

export default buildConfig({
  serverURL: process.env.PAYLOAD_PUBLIC_SERVER_URL || undefined,
  secret: required("PAYLOAD_SECRET"),
  admin: {
    user: Users.slug,
    meta: { titleSuffix: " · Zampilo CMS" },
    importMap: { baseDir: path.resolve(dirname) },
  },
  // Pannello sempre in italiano (con più lingue Payload segue quella del browser).
  i18n: { supportedLanguages: { it }, fallbackLanguage: "it" },
  // Contenuti in 5 lingue; se manca una traduzione si mostra l'italiano.
  localization: {
    locales: LOCALES.map((code) => ({ code, label: LOCALE_LABELS[code] })),
    defaultLocale: DEFAULT_LOCALE,
    fallback: true,
  },
  collections: [Pages, CategoryContent, Media, Users],
  editor: lexicalEditor(),
  // Stesso Postgres di Medusa, schema separato "payload": nessuna tabella condivisa.
  db: postgresAdapter({
    pool: { connectionString: required("DATABASE_URL") },
    schemaName: process.env.PAYLOAD_DB_SCHEMA || "payload",
    migrationDir: path.resolve(dirname, "migrations"),
    // Sviluppo: schema sincronizzato in automatico. Produzione: solo migration, applicate
    // da sole all'avvio (prodMigrations). Le migration usano lo schema "payload".
    push: process.env.NODE_ENV !== "production" && process.env.PAYLOAD_DB_PUSH !== "false",
    prodMigrations: migrations,
  }),
  sharp,
  plugins: s3Bucket
    ? [
        s3Storage({
          collections: {
            media: {
              prefix: "cms",
              // File serviti direttamente da S3/CDN, non attraverso il CMS.
              disablePayloadAccessControl: true,
              generateFileURL: ({ filename, prefix }) => publicFileUrl(process.env.S3_FILE_URL, prefix, filename),
            },
          },
          bucket: s3Bucket,
          config: {
            endpoint: process.env.S3_ENDPOINT || undefined,
            region: process.env.S3_REGION || "us-east-1",
            forcePathStyle: Boolean(process.env.S3_ENDPOINT),
            credentials: {
              accessKeyId: required("S3_ACCESS_KEY_ID"),
              secretAccessKey: required("S3_SECRET_ACCESS_KEY"),
            },
          },
        }),
      ]
    : [],
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  graphQL: { disable: true },
  telemetry: false,
})
