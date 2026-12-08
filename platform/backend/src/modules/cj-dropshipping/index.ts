import { Module } from "@medusajs/framework/utils"
import CjDropshippingModuleService from "./service"

export const CJ_DROPSHIPPING_MODULE = "cjDropshipping"

export default Module(CJ_DROPSHIPPING_MODULE, {
  service: CjDropshippingModuleService,
})

export type { CjModuleOptions } from "./types"
export { default as CjDropshippingModuleService } from "./service"
