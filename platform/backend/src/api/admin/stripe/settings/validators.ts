import {
  StripeSettingsUpdateSchema,
  type StripeSettingsUpdate,
  StripeTestConnectionSchema,
  type StripeTestConnection,
} from "../../../../utils/stripe/settings"

/**
 * POST /admin/stripe/settings: campi da salvare (prefissi e formato validati uno
 * per uno), "reset" per tornare al .env e "version" per rifiutare un salvataggio
 * basato su dati vecchi. La coerenza test/live si controlla nel workflow.
 * Gli schemi stanno in utils/stripe/settings.ts perché validano anche i valori letti dal database.
 */
export const AdminUpdateStripeSettings = StripeSettingsUpdateSchema
export type AdminUpdateStripeSettingsType = StripeSettingsUpdate

/** POST /admin/stripe/settings/test-connection: chiave nuova facoltativa (altrimenti quella salvata). */
export const AdminTestStripeConnection = StripeTestConnectionSchema
export type AdminTestStripeConnectionType = StripeTestConnection
