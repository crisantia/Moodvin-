/**
 * Il seed dello starter creava le regioni fiscali senza tax provider:
 * il calcolo delle tasse del carrello fallisce ("Unable to retrieve the tax
 * provider with id: null"). Medusa registra di default il provider `tp_system`.
 */

export const DEFAULT_TAX_PROVIDER_ID = "tp_system";

export type TaxRegionSnapshot = {
  id: string;
  country_code: string;
  provider_id: string | null;
};

/** Aggiornamenti per le regioni fiscali senza provider. */
export const buildMissingTaxProviderUpdates = (
  taxRegions: TaxRegionSnapshot[],
  providerId: string = DEFAULT_TAX_PROVIDER_ID
) =>
  taxRegions
    .filter((taxRegion) => !taxRegion.provider_id)
    .map((taxRegion) => ({ id: taxRegion.id, provider_id: providerId }));
