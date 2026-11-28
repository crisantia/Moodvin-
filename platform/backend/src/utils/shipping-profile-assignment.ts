import { Modules } from "@medusajs/framework/utils";

/**
 * Funzioni pure usate dal workflow `assign-shipping-profile`.
 * Le opzioni di spedizione si applicano solo ai prodotti collegati al loro
 * shipping profile: un prodotto senza profilo non ha opzioni nel checkout.
 */

export type ProductShippingSnapshot = {
  id: string;
  shipping_profile?: { id: string } | null;
};

/** Prodotti senza shipping profile collegato. */
export const selectProductsWithoutShippingProfile = (
  products: ProductShippingSnapshot[]
): ProductShippingSnapshot[] =>
  products.filter((product) => !product.shipping_profile?.id);

/** Link prodotto ↔ shipping profile per il modulo fulfillment. */
export const buildProductShippingProfileLinks = (
  products: ProductShippingSnapshot[],
  shippingProfileId: string
) => {
  if (!shippingProfileId) {
    throw new Error("shipping_profile_id è obbligatorio");
  }

  return products.map((product) => ({
    [Modules.PRODUCT]: { product_id: product.id },
    [Modules.FULFILLMENT]: { shipping_profile_id: shippingProfileId },
  }));
};
