import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../modules/cj-dropshipping"
import { runCjOrderSync } from "../workflows/cj/cj-order-runners"

/**
 * Ogni 2 ore: stato e tracking degli ordini CJ aperti (con il webhook è solo
 * una rete di sicurezza) e nuovi tentativi per gli invii falliti.
 * Le chiamate ordini non consumano punti CJ (vedi docs/adr/0003-cj-dropshipping.md).
 */
export default async function syncCjOrdersJob(container: MedusaContainer) {
  const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
  if (!(await cj.isConfigured())) return

  const summary = await runCjOrderSync(container, { limit: 100 })
  container
    .resolve(ContainerRegistrationKeys.LOGGER)
    .info(
      `CJ ordini: ${summary.synced} sincronizzati, ${summary.syncErrors} errori, ${summary.retried} reinviati, ${summary.retryErrors} reinvii falliti`
    )
}

export const config = {
  name: "sync-cj-orders",
  schedule: "15 */2 * * *",
}
