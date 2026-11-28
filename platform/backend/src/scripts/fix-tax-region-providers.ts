import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateTaxRegionsWorkflow } from "@medusajs/medusa/core-flows";
import {
  buildMissingTaxProviderUpdates,
  TaxRegionSnapshot,
} from "../utils/tax-region-providers";

/**
 * Assegna il tax provider di sistema alle regioni fiscali che non ne hanno uno
 * (bug del seed dello starter che blocca la scelta della spedizione). Idempotente.
 *
 * Uso:
 *   docker compose exec medusa yarn medusa exec ./src/scripts/fix-tax-region-providers.ts
 */
export default async function fixTaxRegionProviders({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const { data } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code", "provider_id"],
  });

  const updates = buildMissingTaxProviderUpdates(
    data as unknown as TaxRegionSnapshot[]
  );

  if (!updates.length) {
    logger.info("Tutte le regioni fiscali hanno già un tax provider.");
    return;
  }

  await updateTaxRegionsWorkflow(container).run({ input: updates });

  logger.info(`Tax provider assegnato a ${updates.length} regioni fiscali.`);
}
