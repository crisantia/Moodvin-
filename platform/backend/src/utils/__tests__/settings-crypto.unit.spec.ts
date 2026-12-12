import { randomBytes } from "crypto"
import {
  decryptSecret,
  encryptSecret,
  isEncryptedSecret,
  parseEncryptionKey,
  secretFingerprint,
  secretLast4,
  SECRET_PREFIX,
  SettingsEncryptionError,
} from "../config/secret-crypto"

const KEY = randomBytes(32)
const PATH = "cj/api_key"

/** Sostituisce un carattere base64 di una parte del valore cifrato (0 = iv, 1 = tag, 2 = dati). */
const tamper = (payload: string, part: number): string => {
  const parts = payload.slice(SECRET_PREFIX.length).split(":")
  const bytes = Buffer.from(parts[part], "base64")
  bytes[0] ^= 0xff
  parts[part] = bytes.toString("base64")
  return SECRET_PREFIX + parts.join(":")
}

describe("parseEncryptionKey", () => {
  it("accetta 32 byte in base64 (openssl rand -base64 32)", () => {
    const raw = KEY.toString("base64")
    expect(parseEncryptionKey(raw)?.equals(KEY)).toBe(true)
    expect(parseEncryptionKey(`  ${raw}\n`)?.equals(KEY)).toBe(true)
  })

  it("accetta 64 caratteri esadecimali", () => {
    expect(parseEncryptionKey(KEY.toString("hex"))?.equals(KEY)).toBe(true)
  })

  it("restituisce null se la variabile manca o è vuota", () => {
    expect(parseEncryptionKey(undefined)).toBeNull()
    expect(parseEncryptionKey("")).toBeNull()
    expect(parseEncryptionKey("   ")).toBeNull()
  })

  it("rifiuta chiavi della lunghezza sbagliata o non codificate", () => {
    expect(() => parseEncryptionKey(randomBytes(16).toString("base64"))).toThrow(SettingsEncryptionError)
    expect(() => parseEncryptionKey("supersecret")).toThrow(/32 byte/)
    expect(() => parseEncryptionKey("ç".repeat(44))).toThrow(SettingsEncryptionError)
  })
})

describe("encryptSecret / decryptSecret", () => {
  it("andata e ritorno: il testo in chiaro non compare nel valore salvato", () => {
    const secret = "CJ1234567@api@0123456789abcdef"
    const payload = encryptSecret(secret, KEY, PATH)
    expect(isEncryptedSecret(payload)).toBe(true)
    expect(payload).not.toContain(secret)
    expect(payload).not.toContain("0123456789abcdef")
    expect(decryptSecret(payload, KEY, PATH)).toBe(secret)
  })

  it("ogni cifratura usa un IV nuovo (stesso segreto, valori diversi)", () => {
    const a = encryptSecret("same-secret", KEY, PATH)
    const b = encryptSecret("same-secret", KEY, PATH)
    expect(a).not.toBe(b)
    expect(decryptSecret(a, KEY, PATH)).toBe(decryptSecret(b, KEY, PATH))
  })

  it("gestisce caratteri non ASCII", () => {
    const secret = "chiave-è-ü-🔑"
    expect(decryptSecret(encryptSecret(secret, KEY, PATH), KEY, PATH)).toBe(secret)
  })

  it.each([
    ["IV", 0],
    ["tag di autenticazione", 1],
    ["dati cifrati", 2],
  ])("rileva l'alterazione di %s", (_, part) => {
    const payload = encryptSecret("CJ-secret-key", KEY, PATH)
    expect(() => decryptSecret(tamper(payload, part), KEY, PATH)).toThrow(SettingsEncryptionError)
  })

  it("rifiuta una chiave di cifratura diversa", () => {
    const payload = encryptSecret("CJ-secret-key", KEY, PATH)
    expect(() => decryptSecret(payload, randomBytes(32), PATH)).toThrow(/SETTINGS_ENCRYPTION_KEY/)
  })

  it("rifiuta un valore copiato su un altro percorso (AAD)", () => {
    const payload = encryptSecret("CJ-secret-key", KEY, PATH)
    expect(() => decryptSecret(payload, KEY, "stripe/api_key")).toThrow(SettingsEncryptionError)
  })

  it("rifiuta formati sconosciuti o troncati", () => {
    expect(() => decryptSecret("in-chiaro", KEY, PATH)).toThrow(/formato/)
    expect(() => decryptSecret(`${SECRET_PREFIX}abc`, KEY, PATH)).toThrow(/danneggiato/)
  })
})

describe("secretLast4 / secretFingerprint", () => {
  it("mostra solo le ultime 4 cifre", () => {
    expect(secretLast4("CJ1234567@api@abcd")).toBe("abcd")
  })

  it("impronta stabile, breve e diversa per chiavi diverse", () => {
    expect(secretFingerprint("key-a")).toBe(secretFingerprint("key-a"))
    expect(secretFingerprint("key-a")).not.toBe(secretFingerprint("key-b"))
    expect(secretFingerprint("key-a")).toMatch(/^[0-9a-f]{16}$/)
    expect(secretFingerprint("key-a")).not.toContain("key-a")
  })
})
