import { createRemoteLinkStep } from "@medusajs/medusa/core-flows";
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { getProductShippingSnapshotsStep } from "../steps";
import {
  buildProductShippingProfileLinks,
  selectProductsWithoutShippingProfile,
} from "../../../utils/shipping-profile-assignment";

export type AssignShippingProfileInput = {
  shipping_profile_id: string;
  /** Se omesso, considera tutti i prodotti. */
  product_ids?: string[];
};

export type AssignShippingProfileResult = {
  assigned_product_ids: string[];
  skipped_count: number;
};

/**
 * Collega a uno shipping profile i prodotti che non ne hanno uno.
 *
 * - Idempotente: i prodotti già collegati vengono saltati.
 * - Batch: una lettura e una scrittura di link per tutti i prodotti.
 * - Compensazione: `createRemoteLinkStep` rimuove i link creati se il workflow fallisce.
 */
export const assignShippingProfileWorkflow = createWorkflow(
  "assign-shipping-profile",
  function (input: AssignShippingProfileInput) {
    const snapshotInput = transform({ input }, ({ input }) => ({
      product_ids: input.product_ids,
    }));

    const products = getProductShippingSnapshotsStep(snapshotInput);

    const unassigned = transform({ products }, ({ products }) =>
      selectProductsWithoutShippingProfile(products)
    );

    when({ unassigned }, ({ unassigned }) => unassigned.length > 0).then(() => {
      const links = transform({ unassigned, input }, ({ unassigned, input }) =>
        buildProductShippingProfileLinks(unassigned, input.shipping_profile_id)
      );

      createRemoteLinkStep(links);
    });

    const result = transform(
      { products, unassigned },
      ({ products, unassigned }): AssignShippingProfileResult => ({
        assigned_product_ids: unassigned.map((product) => product.id),
        skipped_count: products.length - unassigned.length,
      })
    );

    return new WorkflowResponse(result);
  }
);
