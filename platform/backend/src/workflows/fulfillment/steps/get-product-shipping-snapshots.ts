import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { ProductShippingSnapshot } from "../../../utils/shipping-profile-assignment";

export type GetProductShippingSnapshotsInput = {
  product_ids?: string[];
};

const PRODUCT_FIELDS = ["id", "shipping_profile.id"];

/**
 * Legge con una sola query i prodotti e il loro shipping profile.
 * Step di sola lettura: non serve compensazione.
 */
export const getProductShippingSnapshotsStep = createStep(
  "get-product-shipping-snapshots",
  async (input: GetProductShippingSnapshotsInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);

    const { data } = await query.graph({
      entity: "product",
      fields: PRODUCT_FIELDS,
      filters: input.product_ids?.length ? { id: input.product_ids } : {},
    });

    return new StepResponse(data as unknown as ProductShippingSnapshot[]);
  }
);
