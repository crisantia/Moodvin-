import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CJ_DROPSHIPPING_MODULE, type CjDropshippingModuleService } from "../../../modules/cj-dropshipping"
import type { CjOrderDetail } from "../../../modules/cj-dropshipping/lib/types"
import type { CjOrderLike } from "../../../utils/cj/order-sync"

export type CjOrderRecord = CjOrderLike & { order_number: string }

/** Legge il record cj_order e il dettaglio aggiornato da CJ. Solo lettura. */
export const fetchCjOrderDetailStep = createStep(
  "fetch-cj-order-detail",
  async ({ id }: { id: string }, { container }) => {
    const cj = container.resolve<CjDropshippingModuleService>(CJ_DROPSHIPPING_MODULE)
    const record = (await cj.retrieveCjOrder(id)) as unknown as CjOrderRecord
    const detail: CjOrderDetail | null = record.cj_order_id
      ? await (await cj.getClient()).getOrderDetail(record.cj_order_id)
      : null
    return new StepResponse({ record, detail })
  }
)
