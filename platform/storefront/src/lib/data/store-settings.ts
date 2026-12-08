"use server"

import { getCacheOptions } from "@/lib/data/cookies"
import { DEFAULT_PUBLIC_STORE_FLAGS, normalizePublicStoreFlags, type PublicStoreFlags } from "@/lib/store-settings/flags"
import { getSdk } from "@/lib/stores/context"

/**
 * Interruttori pubblici del negozio (Admin → "Impostazioni negozio"). In cache
 * con l'etichetta "store-settings", svuotata dal backend al salvataggio.
 * Se il backend non risponde si usano i predefiniti: il negozio resta com'è.
 */
export const getStoreFlags = async (): Promise<PublicStoreFlags> => {
  try {
    const { flags } = await (await getSdk()).client.fetch<{ flags: unknown }>("/store/store-settings", {
      method: "GET",
      next: { ...(await getCacheOptions("store-settings")) },
    })
    return normalizePublicStoreFlags(flags)
  } catch {
    return DEFAULT_PUBLIC_STORE_FLAGS
  }
}
