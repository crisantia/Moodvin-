import { Module } from "@medusajs/framework/utils"
import AppConfigModuleService from "./service"

export const APP_CONFIG_MODULE = "appConfig"

export default Module(APP_CONFIG_MODULE, {
  service: AppConfigModuleService,
})

export { AppConfigModuleService }
export { DEFAULT_CONFIG_SCOPE } from "./service"
export type { AppConfigModuleOptions, ConfigAuditEntry, ConfigChange, ConfigScope, ConfigSnapshot, StoredConfigValue } from "./service"
