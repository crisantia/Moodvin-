import path from "node:path"
import { defineConfig } from "vitest/config"

/**
 * Test di integrazione: Payload vero su Postgres, schema separato "payload_test"
 * (i dati di sviluppo nello schema "payload" non si toccano). Serve DATABASE_URL.
 *   docker compose exec cms corepack yarn test:int
 */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["src/**/__tests__/**/*.int.test.ts"],
    environment: "node",
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    env: {
      PAYLOAD_SECRET: "test-secret-solo-per-i-test",
      PAYLOAD_DB_SCHEMA: "payload_test",
      S3_BUCKET: "",
      MEDUSA_URL: "",
      MEDUSA_PUBLISHABLE_KEY: "",
      REVALIDATE_SECRET: "test-revalidate",
    },
  },
})
