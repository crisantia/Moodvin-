import { getProductsById } from "@/lib/data/products"
import { HttpTypes } from "@medusajs/types"
import { getTranslations } from "next-intl/server"

import SectionHeader from "@/modules/common/components/ui/section-header"
import ProductPreview from "@/modules/products/components/product-preview"
import { productRowStyles } from "@/modules/common/components/ui/styles"

export default async function ProductRail({
  collection,
  region,
}: {
  collection: HttpTypes.StoreCollection
  region: HttpTypes.StoreRegion
}) {
  const { products } = collection

  if (!products) {
    return null
  }

  const t = await getTranslations("home")
  const productsWithPrices = await getProductsById({
    ids: products.map((p) => p.id!),
    regionId: region.id,
  })

  return (
    <section className="content-container py-10 small:py-14">
      <SectionHeader
        title={collection.title}
        viewAll={{ href: `/collections/${collection.handle}`, label: t("viewAll") }}
      />
      <ul className={productRowStyles}>
        {productsWithPrices &&
          productsWithPrices.map((product) => (
            <li key={product.id}>
              <ProductPreview product={product} region={region} />
            </li>
          ))}
      </ul>
    </section>
  )
}
