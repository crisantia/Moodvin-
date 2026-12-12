/** URL pubblico di un file su S3: <S3_FILE_URL>/<prefisso>/<file>. */
export const publicFileUrl = (base: string | undefined, prefix: string | undefined, filename: string) => {
  if (!base) throw new Error("S3_FILE_URL mancante: serve l'URL pubblico del bucket (es. http://localhost:8333/medusa)")
  const parts = [base.replace(/\/+$/, ""), prefix?.replace(/^\/+|\/+$/g, ""), encodeURIComponent(filename)]
  return parts.filter(Boolean).join("/")
}

/** Caricare immagini è possibile: in sviluppo anche su disco, in produzione solo con S3. */
export const mediaStorageReady = (env: Record<string, string | undefined>) =>
  env.NODE_ENV !== "production" || Boolean(env.S3_BUCKET)
