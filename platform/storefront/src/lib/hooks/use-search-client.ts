"use client"

import { getSearchClient } from "@/lib/search-client"
import { usePublicStore } from "@/lib/stores/public-store"

/** Client di ricerca del negozio corrente (publishable key dal layout radice). */
export const useSearchClient = () => getSearchClient(usePublicStore().publishableKey)
