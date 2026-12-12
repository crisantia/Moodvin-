import { Module } from "@medusajs/framework/utils"
import CjDropshippingModuleService from "./service"

export const CJ_DROPSHIPPING_MODULE = "cjDropshipping"

export default Module(CJ_DROPSHIPPING_MODULE, {
  service: CjDropshippingModuleService,
})

export type { CjModuleOptions, CjRuntimeOptions } from "./types"
export { default as CjDropshippingModuleService, CJ_NOT_CONFIGURED_ERROR, CJ_SETTINGS_TTL_MS } from "./service"
export type { CjSettingsState } from "./service"
