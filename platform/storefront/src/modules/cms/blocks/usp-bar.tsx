import type { CmsBlockOf } from "@/lib/cms/schema"
import { ArrowUturnLeft, ChatBubbleLeftRight, LockClosedSolid, Sparkles, Star, TruckFast } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import type { ComponentType } from "react"

const ICONS: Record<CmsBlockOf<"uspBar">["items"][number]["icon"], ComponentType<{ className?: string }>> = {
  truck: TruckFast,
  return: ArrowUturnLeft,
  lock: LockClosedSolid,
  chat: ChatBubbleLeftRight,
  star: Star,
  leaf: Sparkles,
}

/** Vantaggi (spedizione, resi…): 2 per riga sul telefono, tutti in fila su schermi grandi. */
const UspBarBlock = ({ block }: { block: CmsBlockOf<"uspBar"> }) => (
  <section className="border-y border-ui-border-base bg-white" data-testid="cms-usp-bar">
    <ul
      className={clx("content-container grid grid-cols-2 gap-x-4 gap-y-3 py-4", {
        "small:grid-cols-3": block.items.length === 3,
        "small:grid-cols-4": block.items.length === 4,
      })}
    >
      {block.items.map((item, i) => {
        const Icon = ICONS[item.icon]
        return (
          <li key={item.id ?? i} className="flex items-center gap-2 text-sm text-ui-fg-base">
            <Icon className="h-5 w-5 shrink-0 text-ui-fg-subtle" aria-hidden="true" />
            <span>{item.text}</span>
          </li>
        )
      })}
    </ul>
  </section>
)

export default UspBarBlock
