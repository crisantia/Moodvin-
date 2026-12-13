"use client"

import { childCategories, topLevelCategories } from "@/lib/categories/tree"
import { cx, focusRing } from "@/modules/common/components/ui/styles"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"

/** Categorie principali in fila: 4 da 1024px, 6 da 1280px; il resto da "Tutti i prodotti". */
const MAX_INLINE = 6
const MAX_INLINE_SMALL = 4

const linkClass = cx(
  "inline-flex h-11 items-center text-nav font-medium uppercase tracking-label transition-colors hover:text-brand-aqua",
  focusRing
)

/**
 * Menu categorie dell'header desktop: categorie principali in maiuscoletto
 * spaziato; passando sopra (o con il fuoco) a una categoria con figli si apre
 * un pannello a tutta larghezza con sottocategorie e loro figli.
 */
const MegaMenu = ({ categories }: { categories: HttpTypes.StoreProductCategory[] }) => {
  const t = useTranslations("nav")
  const pathname = usePathname()
  // Pannello aperto legato alla pagina: cambiando pagina si chiude da solo (niente effetti).
  const [opened, setOpened] = useState<{ id: string; path: string } | null>(null)
  const openId = opened && opened.path === pathname ? opened.id : null
  const setOpenId = (id: string | null) => setOpened(id ? { id, path: pathname } : null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const mainCategories = topLevelCategories(categories).slice(0, MAX_INLINE)
  const childrenOf = (id: string) => childCategories(categories, id)

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
  }
  const open = (id: string | null) => {
    cancelClose()
    setOpenId(id)
  }
  const scheduleClose = () => {
    cancelClose()
    closeTimer.current = setTimeout(() => setOpenId(null), 200)
  }

  useEffect(() => cancelClose, [])

  const active = openId ? mainCategories.find((c) => c.id === openId) : undefined
  const activeChildren = active ? childrenOf(active.id) : []

  return (
    <div
      onMouseLeave={scheduleClose}
      onMouseEnter={cancelClose}
      onKeyDown={(e) => e.key === "Escape" && setOpenId(null)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpenId(null)
      }}
    >
      <ul className="flex items-center gap-x-6 medium:gap-x-7" data-testid="nav-categories">
        {mainCategories.map((category, index) => {
          const hasChildren = childrenOf(category.id).length > 0
          return (
            <li key={category.id} className={cx(index >= MAX_INLINE_SMALL && "hidden medium:block")}>
              <LocalizedClientLink
                href={`/categories/${category.handle}`}
                className={cx(linkClass, openId === category.id ? "text-brand-aqua" : "text-brand-ink")}
                onMouseEnter={() => open(hasChildren ? category.id : null)}
                onFocus={() => open(hasChildren ? category.id : null)}
                aria-expanded={hasChildren ? openId === category.id : undefined}
              >
                {category.name}
              </LocalizedClientLink>
            </li>
          )
        })}
        <li>
          <LocalizedClientLink
            href="/store"
            className={cx(linkClass, "text-brand-ink-soft")}
            onMouseEnter={() => open(null)}
            onFocus={() => open(null)}
          >
            {t("allProducts")}
          </LocalizedClientLink>
        </li>
      </ul>

      {active && activeChildren.length > 0 && (
        <div
          className="absolute inset-x-0 top-full border-y border-brand-line bg-white"
          data-testid="mega-menu-panel"
        >
          <div className="content-container grid grid-cols-4 gap-x-12 gap-y-8 py-10">
            {activeChildren.map((child) => (
              <div key={child.id} className="flex flex-col gap-3">
                <LocalizedClientLink
                  href={`/categories/${child.handle}`}
                  className="text-[12px] font-medium uppercase tracking-caps text-brand-ink hover:text-brand-aqua"
                >
                  {child.name}
                </LocalizedClientLink>
                {childrenOf(child.id).map((grandchild) => (
                  <LocalizedClientLink
                    key={grandchild.id}
                    href={`/categories/${grandchild.handle}`}
                    className="text-sm text-brand-ink-soft hover:text-brand-aqua"
                  >
                    {grandchild.name}
                  </LocalizedClientLink>
                ))}
              </div>
            ))}
            <LocalizedClientLink
              href={`/categories/${active.handle}`}
              className="col-span-4 text-nav text-brand-ink-soft underline underline-offset-4 hover:text-brand-aqua"
            >
              {t("viewAllIn", { category: active.name })}
            </LocalizedClientLink>
          </div>
        </div>
      )}
    </div>
  )
}

export default MegaMenu
