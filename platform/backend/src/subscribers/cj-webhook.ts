import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../modules/cj-dropshipping"
import { CJ_WEBHOOK_EVENT } from "../api/hooks/cj/route"
import { errorMessage, webhookOrderRefs } from "../utils/cj/order-sync"
import { syncCjOrderSafely } from "../workflows/cj/cj-order-runners"

/** Webhook di ordini e spedizioni: si sincronizza subito l'ordine CJ. */
const ORDER_TYPES = new Set(["ORDER", "LOGISTIC"])
/** Webhook di catalogo: le varianti toccate passano in cima alla prossima sincronizzazione. */
const CATALOG_TYPES = new Set(["STOCK", "VARIANT", "PRODUCT"])

/** vid e pid citati nel messaggio (CJ usa nomi di campo diversi per tipo). */
const catalogRefs = (params: Record<string, unknown>): { vids: string[]; pids: string[] } => {
  const pick = (...keys: string[]) =>
    keys.flatMap((k) => {
      const v = params[k]
      return Array.isArray(v) ? v.map(String) : v != null && v !== "" ? [String(v)] : []
    })
  return { vids: pick("vid", "variantId", "vids"), pids: pick("pid", "productId", "pids") }
}

/**
 * Elabora in background i webhook CJ già verificati e deduplicati:
 * - ORDER e LOGISTIC: trova l'ordine CJ e lo sincronizza come fa il job;
 * - STOCK, VARIANT, PRODUCT: azzera la data di sincronizzazione delle varianti
 *   toccate, così il job delle giacenze le aggiorna per prime (nessuna chiamata
 *   a CJ qui: costi e quota restano sotto controllo);
 * - altri tipi (saldo, contestazioni…): segnati come ignorati.
 */
export default async function cjWebhookHandler({ event: { data }, container }: SubscriberArgs<{ id: string }>) {
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  const event = await cj.retrieveCjWebhookEvent(data.id).catch(() => null)
  if (!event || event.processed_at) return

  if (!ORDER_TYPES.has(event.type)) {
    try {
      let note: string | null = "Tipo di messaggio non gestito: ignorato"
      if (CATALOG_TYPES.has(event.type)) {
        const params = ((event.payload as { params?: Record<string, unknown> }).params ?? {}) as Record<string, unknown>
        const { vids, pids } = catalogRefs(params)
        const byVid = vids.length ? await cj.listCjVariants({ cj_vid: vids }) : []
        const products = pids.length ? await cj.listCjProducts({ cj_pid: pids }, { relations: ["variants"] }) : []
        const ids = [...new Set([...byVid.map((v) => v.id), ...products.flatMap((p) => (p.variants ?? []).map((v) => v.id))])]
        if (ids.length) await cj.updateCjVariants(ids.map((id) => ({ id, last_synced_at: null })))
        note = ids.length ? null : "Nessuna variante importata corrisponde al messaggio"
      }
      await cj.updateCjWebhookEvents({ id: event.id, processed_at: new Date(), error: note })
    } catch (error) {
      await cj.updateCjWebhookEvents({ id: event.id, error: errorMessage(error) }).catch(() => undefined)
    }
    return
  }

  try {
    const params = ((event.payload as { params?: Record<string, unknown> }).params ?? {}) as Record<string, unknown>
    const refs = webhookOrderRefs(params)
    const filters: Record<string, string>[] = []
    if (refs.cjOrderId) filters.push({ cj_order_id: refs.cjOrderId })
    if (refs.orderNumber) filters.push({ order_number: refs.orderNumber })
    if (refs.trackingNumber) filters.push({ tracking_number: refs.trackingNumber })

    let recordId: string | undefined
    for (const filter of filters) {
      const [match] = await cj.listCjOrders(filter, { take: 1 })
      if (match) {
        recordId = match.id
        break
      }
    }

    if (recordId) await syncCjOrderSafely(container, recordId)
    await cj.updateCjWebhookEvents({
      id: event.id,
      processed_at: new Date(),
      error: recordId ? null : "Ordine CJ non trovato fra quelli inviati da Zampilo",
    })
  } catch (error) {
    await cj.updateCjWebhookEvents({ id: event.id, error: errorMessage(error) }).catch(() => undefined)
  }
}

export const config: SubscriberConfig = {
  event: CJ_WEBHOOK_EVENT,
  context: { subscriberId: "cj-webhook-orders" },
}
