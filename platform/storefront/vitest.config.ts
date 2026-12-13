import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

// Alias "@/…" come in tsconfig, per i test dei componenti (render statico, senza browser).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  esbuild: { jsx: "automatic" },
})
