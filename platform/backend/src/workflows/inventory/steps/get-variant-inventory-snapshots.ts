import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { VariantInventorySnapshot } from "../../../utils/inventory-tracking";

export type GetVariantInventorySnapshotsInput = {
  variant_ids?: string[];
};

const VARIANT_FIELDS = [
  "id",
  "sku",
  "title",
  "product.title",
  "inventory_items.inventory_item_id",
];

/**
 * Legge con una sola query le varianti e i loro inventory item collegati.
 * Step di sola lettura: non serve compensazione.
 */
export const getVariantInventorySnapshotsStep = createStep(
  "get-variant-inventory-snapshots",
  async (input: GetVariantInventorySnapshotsInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);

    const { data } = await query.graph({
      entity: "product_variant",
      fields: VARIANT_FIELDS,
      filters: input.variant_ids?.length ? { id: input.variant_ids } : {},
    });

    return new StepResponse(data as unknown as VariantInventorySnapshot[]);
  }
);
