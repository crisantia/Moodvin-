import ViewAllLink from "@/modules/common/components/view-all-link"
import type { ReactNode } from "react"
import { sectionTitleStyles } from "./styles"

/**
 * Intestazione di sezione: titolo in maiuscoletto a sinistra e, se c'è,
 * "Vedi tutti" sottolineato a destra. Usata da caroselli, griglie e correlati.
 */
export default function SectionHeader({
  title,
  viewAll,
  as: Tag = "h2",
}: {
  title?: ReactNode
  viewAll?: { href: string; label: ReactNode }
  as?: "h2" | "h3"
}) {
  if (!title && !viewAll) return null
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4 small:mb-6">
      {title ? <Tag className={sectionTitleStyles}>{title}</Tag> : <span />}
      {viewAll && <ViewAllLink href={viewAll.href}>{viewAll.label}</ViewAllLink>}
    </div>
  )
}
