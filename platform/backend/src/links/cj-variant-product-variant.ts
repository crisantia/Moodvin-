import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import CjDropshippingModule from "../modules/cj-dropshipping";

/** Variante Medusa ↔ variante CJ (vid): serve per ordini e giacenze. */
export default defineLink(
  ProductModule.linkable.productVariant,
  CjDropshippingModule.linkable.cjVariant
);
