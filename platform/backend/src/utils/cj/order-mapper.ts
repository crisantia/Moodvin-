import type { CjCreateOrderInput, CjFreightOption } from "../../modules/cj-dropshipping/lib/types"

/**
 * Da ordine Medusa a ordine CJ (pattern Mapper, funzione pura).
 * Solo le righe con una variante CJ vanno a CJ: un ordine misto (prodotti tuoi
 * e prodotti CJ) manda a CJ soltanto la sua parte.
 */

export type OrderLike = {
  id: string
  email?: string | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    company?: string | null
    address_1?: string | null
    address_2?: string | null
    city?: string | null
    province?: string | null
    postal_code?: string | null
    country_code?: string | null
    phone?: string | null
  } | null
  items?: { id: string; variant_id?: string | null; quantity: number | string }[] | null
}

export type CjOrderMappingOptions = {
  /** variant_id Medusa → vid CJ (dai module link). */
  vidByVariantId: Record<string, string>
  logisticName: string
  fromCountryCode: string
  autoPay: boolean
  sandbox: boolean
}

export class CjOrderMappingError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CjOrderMappingError"
  }
}

const countryName = (code: string): string => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()) ?? code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}

/** Righe CJ dell'ordine, quantità sommate per vid. */
export const cjLines = (
  order: Pick<OrderLike, "items">,
  vidByVariantId: Record<string, string>
): { vid: string; quantity: number; storeLineItemId: string }[] => {
  const byVid = new Map<string, { vid: string; quantity: number; storeLineItemId: string }>()
  for (const item of order.items ?? []) {
    const vid = item.variant_id ? vidByVariantId[item.variant_id] : undefined
    const quantity = Math.floor(Number(item.quantity))
    if (!vid || !(quantity > 0)) continue
    const current = byVid.get(vid)
    byVid.set(vid, current ? { ...current, quantity: current.quantity + quantity } : { vid, quantity, storeLineItemId: item.id })
  }
  return [...byVid.values()]
}

/** Ordine per CJ, oppure null se l'ordine non contiene prodotti CJ. */
export const mapOrderToCj = (order: OrderLike, options: CjOrderMappingOptions): CjCreateOrderInput | null => {
  const products = cjLines(order, options.vidByVariantId)
  if (!products.length) return null

  const a = order.shipping_address
  const missing = [
    ["indirizzo", a?.address_1],
    ["città", a?.city],
    ["paese", a?.country_code],
    ["nome", a?.first_name || a?.last_name],
  ]
    .filter(([, value]) => !value?.toString().trim())
    .map(([label]) => label)
  if (!a || missing.length) {
    throw new CjOrderMappingError(`Ordine ${order.id}: indirizzo di spedizione incompleto (${missing.join(", ")})`)
  }

  const country = a.country_code!.toUpperCase()
  const name = [a.first_name, a.last_name].filter(Boolean).join(" ").trim()

  return {
    orderNumber: order.id,
    shippingCountryCode: country,
    shippingCountry: countryName(country),
    // CJ richiede la provincia: in Italia può mancare, si usa la città.
    shippingProvince: (a.province || a.city)!.trim(),
    shippingCity: a.city!.trim(),
    shippingCustomerName: name,
    shippingAddress: a.address_1!.trim(),
    shippingAddress2: [a.company, a.address_2].filter(Boolean).join(", ") || undefined,
    shippingZip: a.postal_code?.trim() || undefined,
    shippingPhone: a.phone?.trim() || undefined,
    email: order.email || undefined,
    logisticName: options.logisticName,
    fromCountryCode: options.fromCountryCode.toUpperCase(),
    payType: options.autoPay ? 2 : 3,
    isSandbox: options.sandbox ? 1 : 0,
    remark: `Zampilo ${order.id}`,
    products,
  }
}

/** Corriere: quello preferito se disponibile, altrimenti il più economico. */
export const chooseLogistic = (options: CjFreightOption[], preferred?: string): CjFreightOption | null => {
  if (!options.length) return null
  const wanted = preferred?.trim().toLowerCase()
  const match = wanted ? options.find((o) => o.logisticName.toLowerCase() === wanted) : undefined
  if (match) return match
  const price = (o: CjFreightOption) => Number(o.totalPostageFee ?? o.logisticPrice) || Number.POSITIVE_INFINITY
  return [...options].sort((x, y) => price(x) - price(y))[0]
}

/** Stato CJ → stato interno (vedi CJ_ORDER_STATUSES). */
export const mapCjOrderStatus = (cjStatus: string | null | undefined): "created" | "paid" | "shipped" | "delivered" | "cancelled" | null => {
  switch ((cjStatus ?? "").toUpperCase()) {
    case "CREATED":
    case "IN_CART":
    case "UNPAID":
      return "created"
    case "PENDING":
    case "PROCESSING":
    case "UNSHIPPED":
      return "paid"
    case "SHIPPED":
      return "shipped"
    case "DELIVERED":
      return "delivered"
    case "CANCELLED":
      return "cancelled"
    default:
      return null
  }
}
