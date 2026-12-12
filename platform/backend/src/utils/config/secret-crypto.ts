import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto"

/**
 * Cifratura dei segreti salvati nelle impostazioni (es. chiave API CJ):
 * AES-256-GCM con chiave da SETTINGS_ENCRYPTION_KEY (32 byte, base64 o hex).
 * Genera la chiave con: openssl rand -base64 32
 *
 * Formato salvato: "enc:v1:<iv>:<tag>:<dati>" (base64). Il percorso
 * dell'impostazione (es. "cj/api_key") è usato come dato autenticato (AAD):
 * un valore cifrato copiato su un altro percorso non si decifra.
 */

export const SECRET_PREFIX = "enc:v1:"
const IV_BYTES = 12
const TAG_BYTES = 16

export class SettingsEncryptionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "SettingsEncryptionError"
  }
}

export const ENCRYPTION_KEY_MISSING_MESSAGE =
  "SETTINGS_ENCRYPTION_KEY non impostata: impossibile salvare chiavi segrete dall'Admin. " +
  "Generala con `openssl rand -base64 32`, aggiungila al .env del backend e riavvia Medusa."

/**
 * Chiave da SETTINGS_ENCRYPTION_KEY: 64 caratteri esadecimali oppure base64 di 32 byte.
 * null se vuota; errore se presente ma non valida (meglio fermarsi che cifrare male).
 */
export const parseEncryptionKey = (raw: string | undefined | null): Buffer | null => {
  const value = raw?.trim()
  if (!value) return null
  if (/^[0-9a-fA-F]{64}$/.test(value)) return Buffer.from(value, "hex")
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(value)) {
    const key = Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64")
    if (key.length === 32) return key
  }
  throw new SettingsEncryptionError(
    "SETTINGS_ENCRYPTION_KEY non valida: servono 32 byte in base64 (openssl rand -base64 32) o 64 caratteri esadecimali."
  )
}

export const isEncryptedSecret = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith(SECRET_PREFIX)

export const encryptSecret = (plain: string, key: Buffer, aad: string): string => {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  cipher.setAAD(Buffer.from(aad, "utf8"))
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${SECRET_PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${data.toString("base64")}`
}

/** Decifra; errore se il dato è stato alterato, la chiave è diversa o il percorso non corrisponde. */
export const decryptSecret = (payload: string, key: Buffer, aad: string): string => {
  if (!isEncryptedSecret(payload)) throw new SettingsEncryptionError("Valore segreto in un formato sconosciuto")
  const [iv, tag, data] = payload.slice(SECRET_PREFIX.length).split(":").map((part) => Buffer.from(part ?? "", "base64"))
  if (!iv || iv.length !== IV_BYTES || !tag || tag.length !== TAG_BYTES || !data) {
    throw new SettingsEncryptionError("Valore segreto danneggiato")
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv)
    decipher.setAAD(Buffer.from(aad, "utf8"))
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")
  } catch {
    throw new SettingsEncryptionError(
      "Impossibile decifrare il valore segreto: SETTINGS_ENCRYPTION_KEY diversa da quella usata per salvarlo, o dato alterato"
    )
  }
}

/** Ultimi 4 caratteri, da mostrare al posto del segreto ("…abcd"). */
export const secretLast4 = (secret: string): string => secret.slice(-4)

/** Impronta breve e non reversibile di un segreto (per riconoscere "la stessa chiave" senza salvarla). */
export const secretFingerprint = (secret: string): string =>
  createHash("sha256").update(secret, "utf8").digest("hex").slice(0, 16)
