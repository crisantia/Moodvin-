import { CjSettingsUpdateSchema, type CjSettingsUpdate } from "../../../../utils/cj/settings"

/**
 * POST /admin/cj/settings: campi da salvare (validati uno per uno) e "reset" per
 * tornare al valore del .env / predefinito. Chiavi sconosciute rifiutate.
 * Lo schema sta in utils/cj/settings.ts perché valida anche i valori letti dal database.
 */
export const AdminUpdateCjSettings = CjSettingsUpdateSchema
export type AdminUpdateCjSettingsType = CjSettingsUpdate
