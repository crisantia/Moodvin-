import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import BundleModule from "../modules/bundle"

/** Articolo del bundle → variante fissa (sola lettura: usa bundle_item.variant_id). */
export default defineLink(
  { linkable: BundleModule.linkable.bundleItem, field: "variant_id" },
  ProductModule.linkable.productVariant,
  { readOnly: true }
)
