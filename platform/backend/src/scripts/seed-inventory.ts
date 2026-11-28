import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { trackVariantInventoryWorkflow } from "../workflows/inventory/workflows";

const DEFAULT_STOCKED_QUANTITY = 100;

/**
 * Attiva la gestione del magazzino sulle varianti che non ce l'hanno e
 * imposta lo stock iniziale nel primo magazzino (stock location).
 * Idempotente: si può rilanciare senza duplicare nulla.
 *
 * Uso:
 *   docker compose exec medusa yarn medusa exec ./src/scripts/seed-inventory.ts
 *   docker compose exec medusa yarn medusa exec ./src/scripts/seed-inventory.ts 250
 */
export default async function seedInventory({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const stockedQuantity = args?.[0] ? Number(args[0]) : DEFAULT_STOCKED_QUANTITY;

  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  });

  const stockLocation = stockLocations[0];
  if (!stockLocation) {
    throw new Error(
      "Nessuna stock location trovata: crea un magazzino o esegui prima il seed."
    );
  }

  logger.info(
    `Attivo il magazzino sulle varianti: ${stockedQuantity} pezzi in "${stockLocation.name}"`
  );

  const { result } = await trackVariantInventoryWorkflow(container).run({
    input: {
      stock_location_id: stockLocation.id,
      stocked_quantity: stockedQuantity,
    },
  });

  logger.info(
    `Varianti attivate: ${result.tracked_variant_ids.length}, già gestite e saltate: ${result.skipped_count}`
  );
}
