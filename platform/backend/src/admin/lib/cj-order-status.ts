import type { CjOrderStatus } from "../hooks/api/cj-orders"

/** Etichetta e colore dello stato ordine CJ nell'Admin. */
export const CJ_ORDER_STATUS: Record<CjOrderStatus, { label: string; color: "grey" | "blue" | "orange" | "green" | "red" | "purple" }> = {
  pending: { label: "In invio", color: "grey" },
  created: { label: "Creato su CJ", color: "blue" },
  paid: { label: "Pagato, in lavorazione", color: "purple" },
  shipped: { label: "Spedito", color: "orange" },
  delivered: { label: "Consegnato", color: "green" },
  cancelled: { label: "Annullato", color: "grey" },
  failed: { label: "Invio fallito", color: "red" },
}

export const cjTrackingUrl = (trackingNumber: string) =>
  `https://t.17track.net/en#nums=${encodeURIComponent(trackingNumber.trim())}`
