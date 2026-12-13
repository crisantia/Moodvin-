import type { Context } from "@medusajs/framework/types"
import { InjectTransactionManager, MedusaContext, MedusaError, MedusaService } from "@medusajs/framework/utils"
import {
  decryptSecret,
  encryptSecret,
  ENCRYPTION_KEY_MISSING_MESSAGE,
  isEncryptedSecret,
  parseEncryptionKey,
  SettingsEncryptionError,
} from "../../utils/config/secret-crypto"
import { ConfigAuditLog, ConfigEntry } from "./models"

export type AppConfigModuleOptions = {
  /** SETTINGS_ENCRYPTION_KEY: 32 byte in base64 o hex. Senza, i segreti non si possono salvare. */
  encryptionKey?: string
}

export type ConfigScopeName = "default" | "store"
export type ConfigScope = { scope: ConfigScopeName; scope_id: string }
export const DEFAULT_CONFIG_SCOPE: ConfigScope = { scope: "default", scope_id: "0" }

/** Valore letto: già decodificato (JSON) o decifrato (segreti). */
export type StoredConfigValue = {
  path: string
  /** null se il segreto non si può decifrare (vedi error). */
  value: unknown
  is_secret: boolean
  scope: ConfigScopeName
  updated_by: string | null
  updated_at: Date | null
  /** Segreto salvato ma illeggibile (chiave di cifratura mancante o cambiata). */
  error?: string
}

/** Modifica di un percorso: value null = elimina la riga (torna a variabile d'ambiente / predefinito). */
export type ConfigChange = { path: string; value: unknown; is_secret?: boolean }

/** Stato grezzo di un percorso prima di una modifica, per la compensazione dei workflow. */
export type ConfigSnapshot = {
  path: string
  row: { value: string | null; is_secret: boolean; updated_by: string | null } | null
}

type ConfigEntryRow = {
  id: string
  scope: ConfigScopeName
  scope_id: string
  path: string
  value: string | null
  is_secret: boolean
  updated_by: string | null
  updated_at: Date | string | null
}

/** Una riga dello storico modifiche (mai il valore). */
export type ConfigAuditEntry = {
  id: string
  path: string
  action: "set" | "reset" | "restore"
  is_secret: boolean
  actor_id: string | null
  scope: ConfigScopeName
  scope_id: string
  created_at: Date
}

type ConfigAuditLogRow = Omit<ConfigAuditEntry, "created_at"> & { created_at: Date | string }

type InjectedDependencies = Record<string, unknown>

/**
 * Impostazioni configurabili dall'Admin con ambito (stile core_config_data di Magento).
 * Le scritture passano dai workflow (src/workflows/app-config), che usano
 * snapshot/applyChanges/restore per la compensazione.
 */
class AppConfigModuleService extends MedusaService({ ConfigEntry, ConfigAuditLog }) {
  private readonly encryptionKey_: Buffer | null
  private readonly encryptionKeyError_: string | null
  /** Cresce a ogni scrittura confermata: chi tiene impostazioni in cache sa che deve rileggerle. */
  private revision_ = 0

  constructor(container: InjectedDependencies, options: AppConfigModuleOptions = {}) {
    // eslint-disable-next-line prefer-rest-params
    super(...arguments)
    let key: Buffer | null = null
    let error: string | null = null
    try {
      key = parseEncryptionKey(options?.encryptionKey)
    } catch (e) {
      error = (e as Error).message
    }
    this.encryptionKey_ = key
    this.encryptionKeyError_ = error
  }

  /**
   * Revisione delle impostazioni in questa istanza del server: cambia dopo ogni
   * applyChanges/restore andato a buon fine. Le cache (es. impostazioni Stripe del
   * provider di pagamento) la confrontano per rileggere subito dopo un salvataggio.
   */
  getRevision(): number {
    return this.revision_
  }

  /** true se SETTINGS_ENCRYPTION_KEY è impostata e valida: si possono salvare segreti. */
  canEncrypt(): boolean {
    return !!this.encryptionKey_
  }

  /**
   * Valori salvati sotto un prefisso (es. "cj/"), per percorso. Con scope "store"
   * i valori del negozio sovrascrivono quelli generali ("default").
   */
  async getValues(prefix: string, scope: ConfigScope = DEFAULT_CONFIG_SCOPE): Promise<Record<string, StoredConfigValue>> {
    const scopes =
      scope.scope === "default"
        ? [{ scope: "default" as const, scope_id: DEFAULT_CONFIG_SCOPE.scope_id }]
        : [{ scope: "default" as const, scope_id: DEFAULT_CONFIG_SCOPE.scope_id }, scope]
    const rows = (await this.listConfigEntries({
      path: { $like: `${prefix}%` },
      $or: scopes,
    })) as unknown as ConfigEntryRow[]

    const out: Record<string, StoredConfigValue> = {}
    // Prima i generali, poi quelli del negozio che li sovrascrivono.
    for (const row of [...rows].sort((a, b) => (a.scope === b.scope ? 0 : a.scope === "default" ? -1 : 1))) {
      if (!row.path.startsWith(prefix)) continue
      out[row.path] = this.decode(row)
    }
    return out
  }

  /** Stato grezzo dei percorsi indicati (per ripristinarlo con restore). */
  async snapshot(paths: string[], scope: ConfigScope = DEFAULT_CONFIG_SCOPE): Promise<ConfigSnapshot[]> {
    const rows = await this.rowsFor(paths, scope)
    return paths.map((path) => {
      const row = rows.find((r) => r.path === path)
      return { path, row: row ? { value: row.value, is_secret: row.is_secret, updated_by: row.updated_by } : null }
    })
  }

  /**
   * Applica le modifiche in una transazione e registra ogni percorso nello storico
   * (chi, cosa, quando: mai il valore). I segreti vengono cifrati; se manca
   * SETTINGS_ENCRYPTION_KEY non si scrive nulla e si restituisce un errore chiaro.
   */
  async applyChanges(
    changes: ConfigChange[],
    options: { scope?: ConfigScope; actor_id?: string | null } = {},
    sharedContext?: Context
  ): Promise<void> {
    try {
      await this.applyChanges_(changes, options, sharedContext)
    } finally {
      // Dopo il commit (o un errore): le cache rileggono. Anche dopo un errore, per prudenza.
      this.revision_++
    }
  }

  /** Ripristina lo stato salvato con snapshot (compensazione): righe ricreate o eliminate com'erano. */
  async restore(snapshots: ConfigSnapshot[], scope: ConfigScope = DEFAULT_CONFIG_SCOPE, sharedContext?: Context): Promise<void> {
    try {
      await this.restore_(snapshots, scope, sharedContext)
    } finally {
      this.revision_++
    }
  }

  /** Ultime modifiche registrate sotto un prefisso (es. "stripe/"), dalla più recente. */
  async listAuditLog(
    prefix: string,
    { limit = 20, scope = DEFAULT_CONFIG_SCOPE }: { limit?: number; scope?: ConfigScope } = {}
  ): Promise<ConfigAuditEntry[]> {
    const rows = (await this.listConfigAuditLogs(
      { path: { $like: `${prefix}%` }, scope: scope.scope, scope_id: scope.scope_id },
      { take: Math.min(Math.max(limit, 1), 100), order: { created_at: "DESC" } }
    )) as unknown as ConfigAuditLogRow[]
    return rows
      .filter((r) => r.path.startsWith(prefix))
      .map((r) => ({
        id: r.id,
        path: r.path,
        action: r.action,
        is_secret: r.is_secret,
        actor_id: r.actor_id ?? null,
        scope: r.scope,
        scope_id: r.scope_id,
        created_at: new Date(r.created_at),
      }))
  }

  @InjectTransactionManager()
  protected async applyChanges_(
    changes: ConfigChange[],
    options: { scope?: ConfigScope; actor_id?: string | null } = {},
    @MedusaContext() sharedContext: Context = {}
  ): Promise<void> {
    const scope = options.scope ?? DEFAULT_CONFIG_SCOPE
    if (changes.some((c) => c.is_secret && c.value !== null && c.value !== undefined)) this.assertCanEncrypt()

    const rows = await this.rowsFor(
      changes.map((c) => c.path),
      scope,
      sharedContext
    )
    const audit: Omit<ConfigAuditEntry, "id" | "created_at">[] = []
    for (const change of changes) {
      const row = rows.find((r) => r.path === change.path)
      if (change.value === null || change.value === undefined) {
        if (row) {
          await this.deleteConfigEntries(row.id, sharedContext)
          audit.push({ ...scope, path: change.path, action: "reset", is_secret: row.is_secret, actor_id: options.actor_id ?? null })
        }
        continue
      }
      const is_secret = !!change.is_secret
      const value = is_secret
        ? encryptSecret(String(change.value), this.encryptionKey_!, change.path)
        : JSON.stringify(change.value)
      const data = { value, is_secret, updated_by: options.actor_id ?? null }
      if (row) await this.updateConfigEntries({ id: row.id, ...data }, sharedContext)
      else await this.createConfigEntries({ ...scope, path: change.path, ...data }, sharedContext)
      audit.push({ ...scope, path: change.path, action: "set", is_secret, actor_id: options.actor_id ?? null })
    }
    if (audit.length) await this.createConfigAuditLogs(audit, sharedContext)
  }

  @InjectTransactionManager()
  protected async restore_(
    snapshots: ConfigSnapshot[],
    scope: ConfigScope = DEFAULT_CONFIG_SCOPE,
    @MedusaContext() sharedContext: Context = {}
  ): Promise<void> {
    const rows = await this.rowsFor(
      snapshots.map((s) => s.path),
      scope,
      sharedContext
    )
    const audit: Omit<ConfigAuditEntry, "id" | "created_at">[] = []
    for (const { path, row: previous } of snapshots) {
      audit.push({ ...scope, path, action: "restore", is_secret: previous?.is_secret ?? false, actor_id: null })
      const row = rows.find((r) => r.path === path)
      if (!previous) {
        if (row) await this.deleteConfigEntries(row.id, sharedContext)
      } else if (row) {
        await this.updateConfigEntries({ id: row.id, ...previous }, sharedContext)
      } else {
        await this.createConfigEntries({ ...scope, path, ...previous }, sharedContext)
      }
    }
    if (audit.length) await this.createConfigAuditLogs(audit, sharedContext)
  }

  private assertCanEncrypt(): void {
    if (this.encryptionKey_) return
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, this.encryptionKeyError_ ?? ENCRYPTION_KEY_MISSING_MESSAGE)
  }

  private async rowsFor(paths: string[], scope: ConfigScope, sharedContext?: Context): Promise<ConfigEntryRow[]> {
    if (!paths.length) return []
    return (await this.listConfigEntries(
      { path: paths, scope: scope.scope, scope_id: scope.scope_id },
      {},
      sharedContext
    )) as unknown as ConfigEntryRow[]
  }

  private decode(row: ConfigEntryRow): StoredConfigValue {
    const base = {
      path: row.path,
      is_secret: row.is_secret,
      scope: row.scope,
      updated_by: row.updated_by ?? null,
      updated_at: row.updated_at ? new Date(row.updated_at) : null,
    }
    if (row.value === null) return { ...base, value: null }
    if (row.is_secret) {
      if (!this.encryptionKey_) {
        return { ...base, value: null, error: this.encryptionKeyError_ ?? "SETTINGS_ENCRYPTION_KEY non impostata" }
      }
      if (!isEncryptedSecret(row.value)) return { ...base, value: null, error: "Segreto salvato in chiaro: ignorato" }
      try {
        return { ...base, value: decryptSecret(row.value, this.encryptionKey_, row.path) }
      } catch (e) {
        return { ...base, value: null, error: e instanceof SettingsEncryptionError ? e.message : String(e) }
      }
    }
    try {
      return { ...base, value: JSON.parse(row.value) }
    } catch {
      return { ...base, value: row.value }
    }
  }
}

export default AppConfigModuleService
