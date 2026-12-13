import { createHash } from "crypto"
import type { StoredConfigValue } from "../../modules/app-config"
import {
  resolveStripeSettings,
  type ResolvedStripeSettings,
  type SavedStripeValue,
  STRIPE_SETTING_KEYS,
  STRIPE_SETTINGS_PREFIX,
  type StripeSettingAudit,
  type StripeSettingKey,
  type StripeSettings,
  stripeSettingPath,
} from "./settings"

/**
 * Lettura delle impostazioni Stripe con cache in memoria.
 *
 * - TTL di STRIPE_SETTINGS_TTL_MS: con più istanze (server + worker) un
 *   salvataggio arriva alle altre entro questo tempo.
 * - Sull'istanza che salva vale subito: appConfig incrementa la sua revisione dopo
 *   ogni scrittura confermata (applyChanges/restore) e qui la cache vale solo per
 *   la revisione con cui è stata letta.
 * - Una sola lettura alla volta anche con molte richieste in parallelo.
 */

export const STRIPE_SETTINGS_TTL_MS = 30_000

/** Il minimo di appConfig che serve qui (il servizio vero o un finto nei test). */
export type StripeSettingsReader = {
  getValues(prefix: string): Promise<Record<string, StoredConfigValue>>
  getRevision?(): number
}

export type StripeSettingsState = ResolvedStripeSettings & { audit: StripeSettingAudit }

export type SavedStripeSettings = {
  saved: Partial<Record<StripeSettingKey, SavedStripeValue>>
  audit: StripeSettingAudit
}

/** Valori salvati nell'Admin (grezzi, non ancora risolti) con autore e data. */
export const readSavedStripeSettings = async (reader: StripeSettingsReader | null): Promise<SavedStripeSettings> => {
  const saved: SavedStripeSettings["saved"] = {}
  const audit: StripeSettingAudit = {}
  if (reader) {
    const stored = await reader.getValues(STRIPE_SETTINGS_PREFIX)
    for (const key of STRIPE_SETTING_KEYS) {
      const entry = stored[stripeSettingPath(key)]
      if (!entry) continue
      saved[key] = { value: entry.value, ...(entry.error ? { error: entry.error } : {}) }
      audit[key] = { updated_at: entry.updated_at, updated_by: entry.updated_by }
    }
  }
  return { saved, audit }
}

/**
 * Versione del gruppo di impostazioni salvate: impronta di (campo, data di
 * modifica) di ogni riga. Cambia a ogni salvataggio o ripristino; l'Admin la
 * rimanda con il salvataggio e, se nel frattempo qualcun altro ha salvato, il
 * server risponde 409 invece di mescolare le due modifiche.
 */
export const stripeSettingsVersion = (audit: StripeSettingAudit): string => {
  const parts = STRIPE_SETTING_KEYS.filter((key) => audit[key]).map(
    (key) => `${key}@${audit[key]?.updated_at ? audit[key]!.updated_at!.getTime() : 0}`
  )
  return createHash("sha256").update(parts.join("|"), "utf8").digest("hex").slice(0, 16)
}

/** Legge dal database (se appConfig c'è) e risolve Admin > .env > predefinito. */
export const loadStripeSettings = async (
  reader: StripeSettingsReader | null,
  env: Partial<StripeSettings>
): Promise<StripeSettingsState> => {
  const { saved, audit } = await readSavedStripeSettings(reader)
  return { ...resolveStripeSettings(saved, env), audit }
}

export class StripeSettingsSource {
  private cached_: { at: number; revision: number; state: StripeSettingsState } | null = null
  private inFlight_: Promise<StripeSettingsState> | null = null
  private generation_ = 0

  constructor(
    private readonly reader_: () => StripeSettingsReader | null,
    private readonly env_: Partial<StripeSettings>,
    private readonly ttlMs_: number = STRIPE_SETTINGS_TTL_MS,
    private readonly now_: () => number = Date.now
  ) {}

  /** Livello ".env" usato da questa sorgente (per la vista Admin). */
  get env(): Readonly<Partial<StripeSettings>> {
    return this.env_
  }

  async get({ fresh = false }: { fresh?: boolean } = {}): Promise<StripeSettingsState> {
    if (fresh) this.invalidate()
    const reader = this.safeReader()
    const revision = reader?.getRevision?.() ?? 0
    const cached = this.cached_
    if (cached && cached.revision === revision && this.now_() - cached.at < this.ttlMs_) return cached.state

    if (!this.inFlight_) {
      const generation = this.generation_
      const load = loadStripeSettings(reader, this.env_)
        .then((state) => {
          // Una lettura partita prima di un'invalidazione non finisce in memoria.
          if (generation === this.generation_) this.cached_ = { at: this.now_(), revision, state }
          return state
        })
        .finally(() => {
          if (this.inFlight_ === load) this.inFlight_ = null
        })
      this.inFlight_ = load
    }
    return this.inFlight_
  }

  /** Dimentica i valori in memoria: la prossima lettura va al database. */
  invalidate(): void {
    this.generation_++
    this.cached_ = null
    this.inFlight_ = null
  }

  private safeReader(): StripeSettingsReader | null {
    try {
      return this.reader_()
    } catch {
      return null
    }
  }
}

/**
 * Sorgenti condivise per processo, una per istanza di appConfig (rotte Store/Admin).
 * Il provider di pagamento ne crea una sua con il livello ".env" delle sue opzioni.
 */
const shared = new WeakMap<object, StripeSettingsSource>()

export const sharedStripeSettingsSource = (
  appConfig: StripeSettingsReader,
  env: Partial<StripeSettings>
): StripeSettingsSource => {
  let source = shared.get(appConfig)
  if (!source) {
    source = new StripeSettingsSource(() => appConfig, env)
    shared.set(appConfig, source)
  }
  return source
}
