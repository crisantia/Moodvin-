import {
  createInventoryItemsWorkflow,
  createRemoteLinkStep,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { getVariantInventorySnapshotsStep } from "../steps";
import {
  buildInventoryItemsInput,
  buildVariantInventoryLinks,
  selectUntrackedVariants,
} from "../../../utils/inventory-tracking";

export type TrackVariantInventoryInput = {
  stock_location_id: string;
  stocked_quantity: number;
  /** Se omesso, considera tutte le varianti. */
  variant_ids?: string[];
};

export type TrackVariantInventoryResult = {
  tracked_variant_ids: string[];
  skipped_count: number;
};

/**
 * Attiva la gestione del magazzino sulle varianti che non ce l'hanno:
 * crea un inventory item per variante con lo stock iniziale nel magazzino indicato,
 * lo collega alla variante e imposta `manage_inventory: true`.
 *
 * - Idempotente: le varianti già collegate a un inventory item vengono saltate.
 * - Batch: un'operazione per fase per tutte le varianti, nessuna query per singola variante.
 * - Compensazione: gli step core annullano item, livelli e link se un passo successivo fallisce.
 */
export const trackVariantInventoryWorkflow = createWorkflow(
  "track-variant-inventory",
  function (input: TrackVariantInventoryInput) {
    const snapshotInput = transform({ input }, ({ input }) => ({
      variant_ids: input.variant_ids,
    }));

    const variants = getVariantInventorySnapshotsStep(snapshotInput);

    const untracked = transform({ variants }, ({ variants }) =>
      selectUntrackedVariants(variants)
    );

    when({ untracked }, ({ untracked }) => untracked.length > 0).then(() => {
      const inventoryItemsInput = transform(
        { untracked, input },
        ({ untracked, input }) => ({
          input: { items: buildInventoryItemsInput(untracked, input) },
        })
      );

      const inventoryItems =
        createInventoryItemsWorkflow.runAsStep(inventoryItemsInput);

      const links = transform(
        { untracked, inventoryItems },
        ({ untracked, inventoryItems }) =>
          buildVariantInventoryLinks(untracked, inventoryItems)
      );

      createRemoteLinkStep(links);

      const updateVariantsInput = transform({ untracked }, ({ untracked }) => ({
        input: {
          selector: { id: untracked.map((variant) => variant.id) },
          update: { manage_inventory: true },
        },
      }));

      updateProductVariantsWorkflow.runAsStep(updateVariantsInput);
    });

    const result = transform(
      { variants, untracked },
      ({ variants, untracked }): TrackVariantInventoryResult => ({
        tracked_variant_ids: untracked.map((variant) => variant.id),
        skipped_count: variants.length - untracked.length,
      })
    );

    return new WorkflowResponse(result);
  }
);
