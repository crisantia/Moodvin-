import { mapCjOrderStatus } from "./order-mapper"

/**
 * Regole pure per invio e sincronizzazione degli ordini CJ (testate in
 * __tests__/cj-order-sync.unit.spec.ts). Nessuna dipendenza da Medusa o dalla rete.
 */

export type CjOrderStatus = "pending" | "created" | "paid" | "shipped" | "delivered" | "cancelled" | "failed"

export type CjOrderLike = {
  id: string
  status: CjOrderStatus
  cj_order_id?: string | null
  cj_status?: string | null
  logistic_name?: string | null
  tracking_number?: string | null
  fulfillment_id?: string | null
  attempts?: number | null
}

/** Ordini da interrogare su CJ: inviati ma non ancora consegnati o annullati. */
export const SYNCABLE_STATUSES: CjOrderStatus[] = ["created", "paid", "shipped"]

/** Tentativi massimi di invio automatico prima di lasciare l'ordine all'operatore. */
export const MAX_PLACE_ATTEMPTS = 5

export type PlacementDecision = "place" | "skip-no-cj-lines" | "skip-already-placed"

/**
 * Invio idempotente: si invia solo se l'ordine ha righe CJ e non è già stato
 * inviato con successo (un record "failed" si può ritentare).
 */
export const placementDecision = (hasCjLines: boolean, existing: Pick<CjOrderLike, "status"> | null | undefined): PlacementDecision => {
  if (!hasCjLines) return "skip-no-cj-lines"
  if (existing && existing.status !== "failed") return "skip-already-placed"
  return "place"
}

export const shouldRetryPlacement = (order: Pick<CjOrderLike, "status" | "attempts">, max = MAX_PLACE_ATTEMPTS): boolean =>
  order.status === "failed" && (order.attempts ?? 0) < max

const RANK: Record<CjOrderStatus, number> = {
  failed: 0,
  pending: 1,
  created: 2,
  paid: 3,
  shipped: 4,
  delivered: 5,
  cancelled: 6,
}

export type CjOrderDetailLike = {
  orderStatus?: string | null
  trackNumber?: string | null
  logisticName?: string | null
}

/**
 * Aggiornamenti da applicare dopo aver letto l'ordine da CJ. Lo stato non torna
 * mai indietro (CJ può rispondere con stati vecchi da cache); "annullato" e
 * "consegnato" sono finali. Restituisce null se non cambia niente.
 */
export const planCjOrderUpdate = (
  current: CjOrderLike,
  detail: CjOrderDetailLike
): Partial<Pick<CjOrderLike, "status" | "cj_status" | "logistic_name" | "tracking_number">> | null => {
  const update: Partial<Pick<CjOrderLike, "status" | "cj_status" | "logistic_name" | "tracking_number">> = {}

  const cjStatus = detail.orderStatus?.trim() || null
  if (cjStatus && cjStatus !== current.cj_status) update.cj_status = cjStatus

  const tracking = detail.trackNumber?.trim() || null
  if (tracking && tracking !== current.tracking_number) update.tracking_number = tracking

  const logistic = detail.logisticName?.trim() || null
  if (logistic && logistic !== current.logistic_name) update.logistic_name = logistic

  let next = mapCjOrderStatus(cjStatus)
  // Con un numero di tracking l'ordine è almeno spedito, anche se lo stato non è aggiornato.
  if (tracking && (!next || RANK[next] < RANK.shipped)) next = "shipped"
  const finalStatus = current.status === "cancelled" || current.status === "delivered"
  if (next && next !== current.status && !finalStatus && (next === "cancelled" || RANK[next] > RANK[current.status])) {
    update.status = next
  }

  return Object.keys(update).length ? update : null
}

/** Spedizione Medusa da creare: c'è il tracking e non è ancora stata creata. */
export const needsShipment = (order: Pick<CjOrderLike, "tracking_number" | "fulfillment_id" | "status">): boolean =>
  !!order.tracking_number && !order.fulfillment_id && order.status !== "cancelled"

/** Link di tracciamento universale (17TRACK riconosce i corrieri usati da CJ). */
export const trackingUrl = (trackingNumber: string): string =>
  `https://t.17track.net/en#nums=${encodeURIComponent(trackingNumber.trim())}`

/** Riferimenti all'ordine dentro un webhook CJ ORDER/LOGISTIC (i nomi dei campi variano). */
export const webhookOrderRefs = (params: Record<string, unknown>): { cjOrderId?: string; orderNumber?: string; trackingNumber?: string } => {
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = params[key]
      if ((typeof value === "string" && value.trim()) || typeof value === "number") return String(value).trim()
    }
    return undefined
  }
  return {
    cjOrderId: pick("orderId", "cjOrderId", "shipmentOrderId"),
    orderNumber: pick("orderNumber", "orderNum"),
    trackingNumber: pick("trackNumber", "trackingNumber"),
  }
}

/** Messaggio d'errore leggibile e di lunghezza contenuta per last_error. */
export const errorMessage = (error: unknown): string => {
  const e = error as { message?: unknown; code?: unknown }
  const text = typeof e?.message === "string" ? e.message : String(error)
  const code = typeof e?.code === "number" || typeof e?.code === "string" ? ` (codice ${e.code})` : ""
  return `${text}${code}`.slice(0, 1000)
}
