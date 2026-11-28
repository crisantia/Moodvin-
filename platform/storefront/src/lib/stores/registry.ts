/**
 * Registro dei negozi: collega ogni dominio al suo negozio Medusa.
 *
 * Modulo puro (nessun import di Next.js): lo usano sia il middleware sia il
 * codice server, e si testa senza runtime. Vedi docs/12-multistore-multilingua.md.
 */

export const LOCALES = ["it", "fr", "de", "es", "en"] as const
export type Locale = (typeof LOCALES)[number]

export type StoreId = "b2c" | "b2b"

export type StoreConfig = {
  id: StoreId
  name: string
  /** Host serviti dal negozio, con porta se diversa da 80/443 (es. "localhost:8000"). */
  hosts: string[]
  /** Publishable key collegata al sales channel del negozio. */
  publishableKey: string
  locales: readonly Locale[]
  defaultLocale: Locale
  /** Paese ISO-2 usato quando non si deduce da URL o geolocalizzazione. */
  defaultCountry: string
}

type Env = Record<string, string | undefined>

type StoreDefinition = Omit<StoreConfig, "hosts" | "publishableKey"> & {
  hostsEnv: string
  defaultHosts: string
  keyEnv: string
}

const STORE_DEFINITIONS: StoreDefinition[] = [
  {
    id: "b2c",
    name: "B2C",
    hostsEnv: "STORE_B2C_HOSTS",
    defaultHosts: "localhost:8000",
    keyEnv: "STORE_B2C_PUBLISHABLE_KEY",
    locales: LOCALES,
    defaultLocale: "it",
    defaultCountry: "it",
  },
  {
    id: "b2b",
    name: "B2B",
    hostsEnv: "STORE_B2B_HOSTS",
    defaultHosts: "b2b.localhost:8000",
    keyEnv: "STORE_B2B_PUBLISHABLE_KEY",
    locales: LOCALES,
    defaultLocale: "it",
    defaultCountry: "it",
  },
]

/** Normalizza un host: minuscolo, senza spazi e senza "www.". */
export const normalizeHost = (host: string): string =>
  host.trim().toLowerCase().replace(/^www\./, "")

/** Host separati da virgola, normalizzati e senza doppioni ("www.x.it" e "x.it" sono lo stesso host). */
const parseHosts = (value: string): string[] => [
  ...new Set(value.split(",").map(normalizeHost).filter(Boolean)),
]

/**
 * Costruisce i negozi dalle variabili d'ambiente.
 *
 * In sviluppo un negozio senza chiave propria usa `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`,
 * così il progetto funziona anche prima di creare i sales channel. In produzione
 * un negozio senza chiave viene escluso: meglio una 404 che il catalogo sbagliato.
 */
export const buildStoreRegistry = (env: Env): StoreConfig[] => {
  const isProduction = env.NODE_ENV === "production"
  const fallbackKey = isProduction ? undefined : env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY

  const stores = STORE_DEFINITIONS.flatMap(
    ({ hostsEnv, defaultHosts, keyEnv, ...store }): StoreConfig[] => {
      const publishableKey = env[keyEnv] || fallbackKey
      if (!publishableKey) {
        return []
      }
      if (!publishableKey.startsWith("pk_")) {
        throw new Error(`${keyEnv} non è una publishable key valida (deve iniziare con "pk_")`)
      }
      return [{ ...store, hosts: parseHosts(env[hostsEnv] || defaultHosts), publishableKey }]
    }
  )

  const seen = new Map<string, StoreId>()
  for (const store of stores) {
    for (const host of store.hosts) {
      const owner = seen.get(host)
      if (owner) {
        throw new Error(`L'host "${host}" è assegnato sia a ${owner} sia a ${store.id}`)
      }
      seen.set(host, store.id)
    }
  }

  return stores
}

/** Trova il negozio che serve l'host indicato. */
export const resolveStore = (
  host: string | null | undefined,
  stores: StoreConfig[]
): StoreConfig | undefined => {
  if (!host) {
    return undefined
  }
  const normalized = normalizeHost(host)
  return stores.find((store) => store.hosts.includes(normalized))
}
