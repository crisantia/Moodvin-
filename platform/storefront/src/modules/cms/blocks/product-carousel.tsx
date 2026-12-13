import { getCategoryByHandle } from "@/lib/data/categories"
import { getCollectionByHandle } from "@/lib/data/collections"
import { listProducts } from "@/lib/data/products"
import { getRegion } from "@/lib/data/regions"
import type { CmsBlockOf } from "@/lib/cms/schema"
import SectionHeader from "@/modules/common/components/ui/section-header"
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
    <section className="content-container py-10 small:py-14" data-testid="cms-product-carousel">
      <SectionHeader
        title={title}
        viewAll={block.showViewAll !== false && source.viewAll ? { href: source.viewAll, label: t("viewAll") } : undefined}
      />
      <ul className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden small:mx-0 small:grid small:grid-cols-4 small:gap-x-4 small:gap-y-8 small:overflow-visible small:px-0">
        {products.map((product) => (
          <li key={product.id} className="w-[42%] shrink-0 snap-start xsmall:w-[30%] small:w-auto">
            <ProductPreview product={product} region={region} />
          </li>
        ))}
      </ul>
    </section>
  )
}
