import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import type { ReactNode } from "react"

/** Link "Vedi tutti" delle sezioni: testo piccolo sottolineato, stile minimale. */
export default function ViewAllLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <LocalizedClientLink
      href={href}
      className="inline-flex min-h-11 shrink-0 items-center text-nav text-brand-ink-soft underline underline-offset-4 outline-none transition-colors hover:text-brand-aqua focus-visible:ring-2 focus-visible:ring-brand-aqua"
    >
      {children}
    </LocalizedClientLink>
  )
}
