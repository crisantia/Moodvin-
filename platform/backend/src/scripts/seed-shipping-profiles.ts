import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { assignShippingProfileWorkflow } from "../workflows/fulfillment/workflows";

/**
 * Collega i prodotti senza shipping profile al profilo usato dalle opzioni di
 * spedizione, così il checkout mostra le opzioni. Idempotente.
 *
 * Uso:
 *   docker compose exec medusa yarn medusa exec ./src/scripts/seed-shipping-profiles.ts
 */
export default async function seedShippingProfiles({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "shipping_profile_id"],
  });

  const profileIds = [
    ...new Set(shippingOptions.map((option) => option.shipping_profile_id)),
  ].filter(Boolean) as string[];

  if (profileIds.length !== 1) {
    throw new Error(
      `Atteso un solo shipping profile usato dalle opzioni di spedizione, trovati ${profileIds.length}: scegli il profilo esplicitamente.`
    );
  }

  const { result } = await assignShippingProfileWorkflow(container).run({
    input: { shipping_profile_id: profileIds[0] },
  });

  logger.info(
    `Prodotti collegati al profilo ${profileIds[0]}: ${result.assigned_product_ids.length}, già collegati: ${result.skipped_count}`
  );
}
