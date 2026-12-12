import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../modules/cj-dropshipping"
import { placeCjOrderSafely } from "../workflows/cj/cj-order-runners"

/**
 * Ordine effettuato → la parte CJ parte verso CJdropshipping.
 * Non fallisce mai: l'ordine del cliente non dipende da CJ. Gli errori finiscono
 * nel record cj_order ("failed") e il job sync-cj-orders li ritenta.
 */
export default async function cjOrderPlacedHandler({ event: { data }, container }: SubscriberArgs<{ id: string }>) {
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  if (!data?.id || !(await cj.isConfigured())) return
  await placeCjOrderSafely(container, data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "cj-order-placed" },
}
