import { listCategories } from "@/lib/data/categories"
import type { CmsBlockOf } from "@/lib/cms/schema"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import CmsPicture from "../components/cms-picture"
import SectionHeader from "@/modules/common/components/ui/section-header"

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
    <section className="content-container py-10 small:py-14" data-testid="cms-category-grid">
      <SectionHeader title={block.title} />
      <ul className="grid grid-cols-2 gap-3 small:grid-cols-4 large:grid-cols-6">
        {items.map((item, i) => (
          <li key={item.id ?? i}>
            <LocalizedClientLink
              href={`/categories/${item.handle}`}
              className="group flex flex-col gap-3 outline-none focus-visible:ring-2 focus-visible:ring-brand-aqua"
            >
              <div className="aspect-[4/5] overflow-hidden bg-brand-mist">
                {item.image ? (
                  <CmsPicture image={item.image} className="transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
                ) : (
                  <div className="flex h-full items-center justify-center p-3 text-center text-nav font-medium uppercase tracking-label text-brand-muted">{item.name}</div>
                )}
              </div>
              <span className="text-[12px] font-medium uppercase tracking-caps text-brand-ink group-hover:text-brand-aqua">{item.name}</span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
