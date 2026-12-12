import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../modules/cj-dropshipping"
import { errorMessage, shouldRetryPlacement, SYNCABLE_STATUSES, type CjOrderLike } from "../../utils/cj/order-sync"
import { placeCjOrderWorkflow, type PlaceCjOrderResult } from "./workflows/place-cj-order"
import { syncCjOrderWorkflow } from "./workflows/sync-cj-order"

/**
 * Orchestrazione degli ordini CJ condivisa da subscriber, job, webhook e API
 * Admin. Un errore su un ordine non blocca gli altri: viene salvato nel record
 * (last_error) e l'ordine si riprova più tardi.
 */

const cjService = (container: MedusaContainer) => container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)

/** Registra un invio fallito (crea il record se non esiste) senza mai lanciare. */
export const recordCjPlacementFailure = async (container: MedusaContainer, orderId: string, error: unknown): Promise<void> => {
  const cj = cjService(container)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const message = errorMessage(error)
  try {
    const [existing] = await cj.listCjOrders({ order_number: orderId }, { take: 1 })
    if (existing) {
      // La compensazione ha già ripristinato i tentativi: si conta questo fallimento.
      await cj.updateCjOrders({
        id: existing.id,
        status: "failed",
        last_error: message,
        attempts: (existing.attempts ?? 0) + (existing.status === "failed" ? 1 : 0),
      })
    } else {
      await cj.createCjOrders({
        order_number: orderId,
        status: "failed",
        attempts: 1,
        last_error: message,
        sandbox: (await cj.getOptions()).sandbox,
      })
    }
  } catch (persistError) {
    logger.error(`CJ: impossibile registrare l'errore dell'ordine ${orderId}: ${errorMessage(persistError)}`)
  }
  logger.warn(`CJ: invio dell'ordine ${orderId} non riuscito: ${message}`)
}

/** Invia un ordine a CJ; gli errori vengono registrati, mai rilanciati. */
export const placeCjOrderSafely = async (
  container: MedusaContainer,
  orderId: string
): Promise<PlaceCjOrderResult | { decision: "failed"; error: string }> => {
  try {
    const { result } = await placeCjOrderWorkflow(container).run({ input: { order_id: orderId } })
    return result
  } catch (error) {
    await recordCjPlacementFailure(container, orderId, error)
    return { decision: "failed", error: errorMessage(error) }
  }
}

/** Sincronizza un ordine CJ; un errore finisce in last_error senza cambiare lo stato. */
export const syncCjOrderSafely = async (container: MedusaContainer, cjOrderRecordId: string): Promise<boolean> => {
  try {
    await syncCjOrderWorkflow(container).run({ input: { id: cjOrderRecordId } })
    return true
  } catch (error) {
    const cj = cjService(container)
    await cj.updateCjOrders({ id: cjOrderRecordId, last_error: errorMessage(error) }).catch(() => undefined)
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`CJ: sincronizzazione dell'ordine ${cjOrderRecordId} non riuscita: ${errorMessage(error)}`)
    return false
  }
}

export type CjOrderSyncSummary = { synced: number; syncErrors: number; retried: number; retryErrors: number }

/**
 * Un giro di sincronizzazione: aggiorna gli ordini aperti (i meno recenti per
 * primi, al massimo `limit`) e ritenta gli invii falliti sotto il limite di tentativi.
 * Ogni ordine è una transazione a sé (workflow): un errore non ferma il giro.
 */
export const runCjOrderSync = async (container: MedusaContainer, { limit = 100 } = {}): Promise<CjOrderSyncSummary> => {
  const cj = cjService(container)
  const summary: CjOrderSyncSummary = { synced: 0, syncErrors: 0, retried: 0, retryErrors: 0 }
  if (!(await cj.isConfigured())) return summary

  const open = (await cj.listCjOrders(
    { status: SYNCABLE_STATUSES },
    { take: Math.min(limit, 100), order: { updated_at: "ASC" } }
  )) as unknown as CjOrderLike[]
  for (const order of open) {
    if (await syncCjOrderSafely(container, order.id)) summary.synced++
    else summary.syncErrors++
  }

  const failed = (await cj.listCjOrders(
    { status: "failed" },
    { take: Math.min(limit, 100), order: { updated_at: "ASC" } }
  )) as unknown as (CjOrderLike & { order_number: string })[]
  for (const order of failed.filter((o) => shouldRetryPlacement(o))) {
    const result = await placeCjOrderSafely(container, order.order_number)
    if (result.decision === "failed") summary.retryErrors++
    else summary.retried++
  }

  return summary
}
