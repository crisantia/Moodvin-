import { getBundlesForProduct } from "@/lib/data/bundles"
import BundleBox from "./bundle-box"

/**
 * "Spesso comprati insieme" nella pagina prodotto: il primo bundle attivo che
 * contiene il prodotto (prima quelli in cui è il principale). Niente se non ce ne sono.
 */
export default async function ProductBundles({ productId }: { productId: string }) {
  const bundles = await getBundlesForProduct(productId)
  const bundle = bundles[0]
  if (!bundle) return null
  return <BundleBox bundle={bundle} currentProductId={productId} />
}
