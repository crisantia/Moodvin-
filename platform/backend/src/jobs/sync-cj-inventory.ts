import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CJ_DROPSHIPPING_MODULE } from "../modules/cj-dropshipping"
import type CjDropshippingModuleService from "../modules/cj-dropshipping/service"
import { syncCjInventoryWorkflow } from "../workflows/cj/workflows/sync-cj-inventory"

const BATCH_SIZE = 100
/** 10 punti CJ per variante: 2000 varianti = 20.000 punti, meno metà della quota giornaliera base (50.000). */
const MAX_VARIANTS_PER_RUN = 2000

/**
 * Ogni 6 ore: giacenze CJ → magazzino Medusa, a blocchi, partendo dalle varianti
 * sincronizzate meno di recente. Si ferma se la quota CJ è esaurita.
 */
export default async function syncCjInventoryJob(container: MedusaContainer) {
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  if (!(await cj.isConfigured())) return

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const totals = { checked: 0, updated: 0, failed: 0 }

  // Le varianti appena sincronizzate passano in fondo alla coda: si legge sempre
  // dall'inizio (offset 0) e ci si ferma al limite o quando non ne restano.
  while (totals.checked < MAX_VARIANTS_PER_RUN) {
    const { result } = await syncCjInventoryWorkflow(container).run({ input: { limit: BATCH_SIZE, offset: 0 } })
    totals.checked += result.checked
    totals.updated += result.updated
    totals.failed += result.failed
    if (result.quota_exhausted) {
      logger.warn("CJ: quota giornaliera esaurita, sincronizzazione giacenze rimandata")
      break
    }
    if (result.done || result.updated === 0) break
  }

  logger.info(`CJ giacenze: ${totals.checked} varianti controllate, ${totals.updated} aggiornate, ${totals.failed} errori`)
}

export const config = {
  name: "sync-cj-inventory",
  schedule: "0 */6 * * *",
}
