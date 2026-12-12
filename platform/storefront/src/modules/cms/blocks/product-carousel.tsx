import { getCategoryByHandle } from "@/lib/data/categories"
import { getCollectionByHandle } from "@/lib/data/collections"
import { listProducts } from "@/lib/data/products"
import { getRegion } from "@/lib/data/regions"
import type { CmsBlockOf } from "@/lib/cms/schema"
import InteractiveLink from "@/modules/common/components/interactive-link"
import ProductPreview from "@/modules/products/components/product-preview"
import type { HttpTypes } from "@medusajs/types"
import { getTranslations } from "next-intl/server"

/** Filtri della Store API usati qui (come in store/templates/paginated-products). */
type CarouselQuery = HttpTypes.StoreProductParams & {
  limit: number
  category_id?: string[]
  collection_id?: string[]
  handle?: string[]
}

type Source = { query: CarouselQuery; viewAll?: string; fallbackTitle?: string } | null

/** Da dove prendere i prodotti: sempre da Medusa al momento della visita (prezzi aggiornati). */
const resolveSource = async (block: CmsBlockOf<"productCarousel">): Promise<Source> => {
  const limit = block.limit ?? 8
  if (block.source === "category" && block.categoryHandle) {
    const category = await getCategoryByHandle([block.categoryHandle]).catch(() => undefined)
    return category
      ? { query: { category_id: [category.id], limit }, viewAll: `/categories/${category.handle}`, fallbackTitle: category.name }
      : null
  }
  if (block.source === "collection" && block.collectionHandle) {
    const collection = await getCollectionByHandle(block.collectionHandle).catch(() => undefined)
    return collection
      ? { query: { collection_id: [collection.id], limit }, viewAll: `/collections/${collection.handle}`, fallbackTitle: collection.title }
      : null
  }
  const handles = block.productHandles?.map((p) => p.handle) ?? []
  return block.source === "products" && handles.length ? { query: { handle: handles, limit: handles.length } } : null
}

/** Carosello: scorre col dito sul telefono, griglia da 4 su schermi grandi. */
export default async function ProductCarouselBlock({ block, countryCode }: { block: CmsBlockOf<"productCarousel">; countryCode: string }) {
  const [source, region, t] = await Promise.all([resolveSource(block), getRegion(countryCode), getTranslations("home")])
  if (!source || !region) return null

  const { response } = await listProducts({ queryParams: source.query, countryCode }).catch(() => ({ response: { products: [] } }))
  let products = response.products
  // Prodotti scelti a mano: nell'ordine deciso dal redattore.
  if (block.source === "products" && block.productHandles) {
    const order = block.productHandles.map((p) => p.handle)
    products = [...products].sort((a, b) => order.indexOf(a.handle ?? "") - order.indexOf(b.handle ?? ""))
  }
  if (!products.length) return null

  const title = block.title ?? source.fallbackTitle
  return (
    <section className="content-container py-8 small:py-16" data-testid="cms-product-carousel">
      <div className="mb-4 flex items-baseline justify-between gap-4 small:mb-8">
        {title && <h2 className="text-xl font-semibold text-ui-fg-base small:text-2xl">{title}</h2>}
        {block.showViewAll !== false && source.viewAll && <InteractiveLink href={source.viewAll}>{t("viewAll")}</InteractiveLink>}
      </div>
      <ul className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-2 small:mx-0 small:grid small:grid-cols-4 small:gap-x-4 small:gap-y-8 small:overflow-visible small:px-0">
        {products.map((product) => (
          <li key={product.id} className="w-[70%] shrink-0 snap-start xsmall:w-[45%] small:w-auto">
            <ProductPreview product={product} region={region} isFeatured />
          </li>
        ))}
      </ul>
    </section>
  )
}
