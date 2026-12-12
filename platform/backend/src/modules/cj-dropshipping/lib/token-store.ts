import type { CjTokenStore, StoredCjToken } from "./client"

/** Riga del token come salvata nel database del modulo (modello CjToken). */
export type CjTokenRow = {
  id: string
  key_fingerprint: string | null
  open_id: string | null
  access_token: string
  access_token_expires_at: Date | string
  refresh_token: string
  refresh_token_expires_at: Date | string
}

/** Dati da scrivere (le date sono sempre Date). */
export type CjTokenRowData = Omit<CjTokenRow, "id" | "access_token_expires_at" | "refresh_token_expires_at"> & {
  access_token_expires_at: Date
  refresh_token_expires_at: Date
}

/** Accesso alle righe dei token (nel servizio: listCjTokens/createCjTokens/updateCjTokens). */
export interface CjTokenRepository {
  findByFingerprint(fingerprint: string | null): Promise<CjTokenRow | null>
  create(data: CjTokenRowData): Promise<void>
  update(id: string, data: CjTokenRowData): Promise<void>
}

/**
 * Token CJ legato alla chiave API che l'ha ottenuto (impronta sha256, mai la chiave).
 * Cambiando chiave dall'Admin non si riusa il token della chiave precedente: si
 * chiede un token nuovo, in una riga separata (le istanze che usano ancora la
 * chiave vecchia per qualche secondo non sovrascrivono quello nuovo).
 *
 * Le righe di prima di questa modifica non hanno impronta: valgono solo per la
 * chiave del .env (l'unica che poteva averle create) e la prima volta che si
 * salvano ricevono l'impronta.
 */
export const fingerprintTokenStore = (
  repo: CjTokenRepository,
  fingerprint: string,
  { adoptLegacy }: { adoptLegacy: boolean }
): CjTokenStore => {
  const find = async (): Promise<CjTokenRow | null> =>
    (await repo.findByFingerprint(fingerprint)) ?? (adoptLegacy ? await repo.findByFingerprint(null) : null)

  return {
    get: async () => {
      const row = await find()
      if (!row) return null
      return {
        openId: row.open_id ?? null,
        accessToken: row.access_token,
        accessTokenExpiresAt: new Date(row.access_token_expires_at),
        refreshToken: row.refresh_token,
        refreshTokenExpiresAt: new Date(row.refresh_token_expires_at),
      }
    },
    save: async (token: StoredCjToken) => {
      const data: CjTokenRowData = {
        key_fingerprint: fingerprint,
        open_id: token.openId,
        access_token: token.accessToken,
        access_token_expires_at: token.accessTokenExpiresAt,
        refresh_token: token.refreshToken,
        refresh_token_expires_at: token.refreshTokenExpiresAt,
      }
      const row = await find()
      if (row) await repo.update(row.id, data)
      else await repo.create(data)
    },
  }
}
