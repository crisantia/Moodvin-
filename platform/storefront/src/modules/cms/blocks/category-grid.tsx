import { listCategories } from "@/lib/data/categories"
import type { CmsBlockOf } from "@/lib/cms/schema"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import CmsPicture from "../components/cms-picture"

/** Categorie in evidenza: 2 colonne sul telefono, fino a 6 su schermi grandi. Nome da Medusa se non indicato. */
export default async function CategoryGridBlock({ block }: { block: CmsBlockOf<"categoryGrid"> }) {
  const categories = await listCategories().catch(() => [])
  const byHandle = new Map(categories.map((c) => [c.handle, c]))
  // Categorie non più esistenti in Medusa: saltate, niente link rotti.
  const items = block.categories.flatMap((item) => {
    const category = byHandle.get(item.handle)
    return category ? [{ ...item, name: item.label ?? category.name }] : []
  })
  if (!items.length) return null

  return (
    <section className="content-container py-8 small:py-12" data-testid="cms-category-grid">
      {block.title && <h2 className="mb-4 text-xl font-semibold text-ui-fg-base small:mb-6 small:text-2xl">{block.title}</h2>}
      <ul className="grid grid-cols-2 gap-3 small:grid-cols-4 large:grid-cols-6">
        {items.map((item, i) => (
          <li key={item.id ?? i}>
            <LocalizedClientLink
              href={`/categories/${item.handle}`}
              className="group flex flex-col gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
            >
              <div className="aspect-square overflow-hidden rounded-lg bg-neutral-100">
                {item.image ? (
                  <CmsPicture image={item.image} className="transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <div className="flex h-full items-center justify-center p-3 text-center text-lg font-semibold text-neutral-500">{item.name}</div>
                )}
              </div>
              <span className="text-sm font-medium text-ui-fg-base">{item.name}</span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
