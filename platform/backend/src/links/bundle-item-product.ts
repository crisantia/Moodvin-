import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import BundleModule from "../modules/bundle"

/** Articolo del bundle → prodotto (sola lettura: usa bundle_item.product_id, nessuna tabella). */
export default defineLink(
  { linkable: BundleModule.linkable.bundleItem, field: "product_id" },
  ProductModule.linkable.product,
  { readOnly: true }
)
