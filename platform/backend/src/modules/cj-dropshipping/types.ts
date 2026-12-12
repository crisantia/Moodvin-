import type { CjSettings } from "../../utils/cj/settings"

/**
 * Opzioni del modulo (medusa-config.ts): i valori delle variabili d'ambiente CJ_*
 * presenti (cjSettingsFromEnv). Sono il livello ".env" della precedenza
 * Admin > .env > predefinito; i valori effettivi si leggono con getOptions().
 */
export type CjModuleOptions = Partial<CjSettings>

export type { CjRuntimeOptions } from "../../utils/cj/settings"
