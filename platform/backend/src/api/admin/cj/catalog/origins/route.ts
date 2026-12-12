import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { CjApiError } from "../../../../../modules/cj-dropshipping/lib/errors"
import { shipsFrom, summarizeWarehouses, type CjWarehouse } from "../../../../../utils/cj/warehouse-origin"
import { cjServiceOr400, sendCjError } from "../../products/helpers"
import type { AdminCjCatalogOriginsParamsType } from "../../products/validators"

type Origin = { ships_from: string | null; warehouses: CjWarehouse[] }

/**
 * Le giacenze per magazzino cambiano poco: si tengono in memoria 6 ore per
 * processo, così ripetere una ricerca non consuma quota CJ (10 punti a prodotto).
 */
const TTL_MS = 6 * 60 * 60 * 1000
const MAX_ENTRIES = 2000
const cache = new Map<string, { at: number; origin: Origin }>()

const remember = (pid: string, origin: Origin) => {
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string)
  cache.set(pid, { at: Date.now(), origin })
}

/**
 * GET /admin/cj/catalog/origins?pids=a,b — da dove partirebbe la merce di ogni
 * prodotto (magazzini con giacenza e paese di partenza verso l'Italia). Solo letture.
 * Un prodotto che CJ non riesce a leggere torna null: la scheda mostra "—".
 */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const cj = await cjServiceOr400(req, res)
  if (!cj) return
  const { pids } = req.validatedQuery as AdminCjCatalogOriginsParamsType
  const client = await cj.getClient()
  const origins: Record<string, Origin | null> = {}

  try {
    for (const pid of pids) {
      const hit = cache.get(pid)
      if (hit && Date.now() - hit.at < TTL_MS) {
        origins[pid] = hit.origin
        continue
      }
      try {
        const warehouses = summarizeWarehouses(await client.getInventoryByPid(pid))
        const origin = { ships_from: shipsFrom(warehouses), warehouses }
        remember(pid, origin)
        origins[pid] = origin
      } catch (error) {
        // Quota finita o credenziali rifiutate valgono per tutti: si interrompe.
        if (error instanceof CjApiError && (error.isQuotaExhausted || error.isAuth)) throw error
        origins[pid] = null
      }
    }
    res.json({ origins })
  } catch (error) {
    if (!sendCjError(res, error)) throw error
  }
}
