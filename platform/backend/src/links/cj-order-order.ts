import { defineLink } from "@medusajs/framework/utils";
import OrderModule from "@medusajs/medusa/order";
import CjDropshippingModule from "../modules/cj-dropshipping";

/** Ordine Medusa ↔ ordine inviato a CJ. */
export default defineLink(
  OrderModule.linkable.order,
  CjDropshippingModule.linkable.cjOrder
);
