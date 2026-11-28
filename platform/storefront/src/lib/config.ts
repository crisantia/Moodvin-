/**
 * URL del backend Medusa. Il client con la publishable key è per negozio:
 * usa `getSdk()` da `@/lib/stores/context` (vedi docs/12-multistore-multilingua.md).
 */
export const MEDUSA_BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
