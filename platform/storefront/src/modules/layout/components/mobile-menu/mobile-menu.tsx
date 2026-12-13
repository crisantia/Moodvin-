"use client"

import type { Locale } from "@/i18n/locales"
import { childCategories, hasChildCategories, topLevelCategories } from "@/lib/categories/tree"
import { useSession } from "@/lib/context/session-context"
import type { CountryOption } from "@/lib/regions/country-options"
import BrandLogo from "@/modules/common/components/brand-logo"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { cx, focusRing, iconButtonStyles } from "@/modules/common/components/ui/styles"
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, MenuIcon } from "@/modules/common/icons/line-icons"
import { QuoteRequestTrigger } from "@/modules/layout/components/nav-session-actions"
import PreferencesForm from "@/modules/layout/components/preferences-menu/preferences-form"
import PreferencesSummaryBox from "@/modules/layout/components/preferences-menu/preferences-summary-box"
import { useCurrentPreferences } from "@/modules/layout/components/preferences-menu/use-preferences"
import type { HttpTypes } from "@medusajs/types"
import * as Dialog from "@radix-ui/react-dialog"
import { useTranslations } from "next-intl"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"
import { useEffect, useReducer, useRef } from "react"
import { initialMenuState, menuReducer } from "./menu-state"

type Props = {
  categories: HttpTypes.StoreProductCategory[]
  countries: CountryOption[]
  locales: readonly Locale[]
}

const rowClass = cx(
  "flex min-h-14 w-full items-center justify-between gap-4 border-b border-brand-line px-6 text-left text-sm font-medium uppercase tracking-label text-brand-ink transition-colors hover:text-brand-aqua",
  "outline-none focus-visible:bg-brand-paper"
)
const secondaryClass = cx(
  "flex min-h-11 w-full items-center text-left text-sm text-brand-ink-soft transition-colors hover:text-brand-aqua",
  "outline-none focus-visible:underline"
)

/** Riga grande in maiuscoletto con freccia: link a una pagina o pulsante che apre una vista. */
function MenuRow({ href, onClick, label, children }: { href?: string; onClick?: () => void; label?: string; children: ReactNode }) {
  const content = (
    <>
      <span>{children}</span>
      <ChevronRightIcon className="shrink-0 text-brand-muted" />
    </>
  )
  return href ? (
    <LocalizedClientLink href={href} className={rowClass}>
      {content}
    </LocalizedClientLink>
  ) : (
    <button type="button" className={rowClass} onClick={onClick} aria-label={label}>
      {content}
    </button>
  )
}

/** Pulsante di un elenco a discesa aperto (Headless UI Listbox) se il fuoco è lì dentro. */
const openListboxButton = (root: HTMLElement | null, focused: Element | null): HTMLButtonElement | null => {
  if (!root || !focused || !root.contains(focused)) return null
  if (!focused.closest('[role="listbox"]') && focused.getAttribute("aria-expanded") !== "true") return null
  return root.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"][aria-expanded="true"]')
}

/** "Indietro" nelle viste interne: riceve il fuoco all'apertura della vista. */
function BackButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      autoFocus
      className="flex min-h-12 w-full items-center gap-2 px-4 text-nav text-brand-ink-soft outline-none hover:text-brand-aqua focus-visible:underline"
      onClick={onClick}
    >
      <ChevronLeftIcon />
      {children}
    </button>
  )
}

/**
 * Menu del telefono: pulsante hamburger a sinistra del logo che apre un
 * pannello modale (Radix Dialog: focus trap, Esc, blocco dello scroll e dialog
 * annidati come quello del preventivo). Stesse categorie del MegaMenu desktop,
 * link secondari e, in fondo, "Paese e lingua" con il modulo condiviso.
 * Stato (aperto/vista) nel reducer puro di menu-state.ts; si chiude cambiando pagina.
 */
export default function MobileMenu({ categories, countries, locales }: Props) {
  const t = useTranslations("nav")
  const tPrefs = useTranslations("preferences")
  const tAccount = useTranslations("account")
  const pathname = usePathname()
  const { customer } = useSession()
  const { current, locale, summary } = useCurrentPreferences(countries)
  const [{ open, view }, dispatch] = useReducer(menuReducer, initialMenuState)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => dispatch({ type: "routeChange" }), [pathname])

  const back = () => dispatch({ type: "back" })
  const activeCategory = view.kind === "category" ? categories.find((c) => c.id === view.id) : undefined

  return (
    <Dialog.Root open={open} onOpenChange={(next) => dispatch({ type: "openChange", open: next })}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={t("openMenu")}
          className={cx(iconButtonStyles, "-ml-2 small:hidden")}
          data-testid="mobile-menu-button"
        >
          <MenuIcon />
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-brand-ink/30 motion-safe:data-[state=open]:animate-fade-in" />
        <Dialog.Content
          ref={contentRef}
          aria-describedby={undefined}
          onEscapeKeyDown={(event) => {
            // Esc con l'elenco dei paesi aperto chiude solo l'elenco, non il menu.
            // Radix intercetta Esc prima della Listbox: la chiudiamo noi dal suo pulsante.
            const listboxButton = openListboxButton(contentRef.current, document.activeElement)
            if (listboxButton) {
              event.preventDefault()
              listboxButton.click()
            }
          }}
          className="fixed inset-y-0 left-0 z-[70] flex w-full max-w-[420px] flex-col bg-white text-brand-ink shadow-xl outline-none motion-safe:data-[state=open]:animate-drawer-in-left"
          data-testid="mobile-menu"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-brand-line pl-5 pr-1">
            <Dialog.Title className="sr-only">{t("menu")}</Dialog.Title>
            <LocalizedClientLink href="/" aria-label={t("home")} className={focusRing}>
              <BrandLogo className="h-6" />
            </LocalizedClientLink>
            <Dialog.Close asChild>
              <button type="button" aria-label={t("closeMenu")} className={iconButtonStyles} data-testid="mobile-menu-close">
                <CloseIcon />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain">
            {view.kind === "root" && (
              <>
                <nav aria-label={t("categories")} className="py-2">
                  <ul>
                    {topLevelCategories(categories).map((category) => (
                      <li key={category.id}>
                        {hasChildCategories(categories, category.id) ? (
                          <MenuRow
                            onClick={() => dispatch({ type: "showCategory", id: category.id })}
                            label={t("showSubcategories", { category: category.name })}
                          >
                            {category.name}
                          </MenuRow>
                        ) : (
                          <MenuRow href={`/categories/${category.handle}`}>{category.name}</MenuRow>
                        )}
                      </li>
                    ))}
                    <li>
                      <MenuRow href="/store">{t("allProducts")}</MenuRow>
                    </li>
                  </ul>
                </nav>

                <ul className="flex flex-col gap-1 px-6 pb-6 pt-4">
                  <li>
                    <LocalizedClientLink href="/account" className={secondaryClass} data-testid="mobile-menu-account">
                      {customer ? tAccount("nav.hello", { name: customer.first_name ?? "" }) : t("loginRegister")}
                    </LocalizedClientLink>
                  </li>
                  <li>
                    <QuoteRequestTrigger>
                      <button type="button" className={secondaryClass} data-testid="mobile-menu-quote">
                        {t("quoteRequest")}
                      </button>
                    </QuoteRequestTrigger>
                  </li>
                  <li>
                    <LocalizedClientLink href="/contact" className={secondaryClass}>
                      {t("support")}
                    </LocalizedClientLink>
                  </li>
                </ul>
              </>
            )}

            {view.kind === "category" && activeCategory && (
              <nav aria-label={activeCategory.name} className="pb-6">
                <BackButton onClick={back}>{t("back")}</BackButton>
                <p className="px-6 pb-3 pt-2 text-lg font-medium">{activeCategory.name}</p>
                <ul className="border-t border-brand-line">
                  <li>
                    <MenuRow href={`/categories/${activeCategory.handle}`}>
                      {t("viewAllIn", { category: activeCategory.name })}
                    </MenuRow>
                  </li>
                  {childCategories(categories, activeCategory.id).map((child) => (
                    <li key={child.id}>
                      <MenuRow href={`/categories/${child.handle}`}>{child.name}</MenuRow>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            {view.kind === "preferences" && current && (
              <div className="pb-8">
                <BackButton onClick={back}>{t("back")}</BackButton>
                <div className="px-6">
                  <p className="pb-5 pt-2 text-lg font-medium">{tPrefs("title")}</p>
                  {/* Un solo Salva applica paese e lingua insieme, come nel pannello desktop. */}
                  <PreferencesForm
                    countries={countries}
                    locales={locales}
                    current={current}
                    locale={locale}
                    onDone={back}
                    inlineOptions
                    showTitle={false}
                  />
                </div>
              </div>
            )}
          </div>

          {view.kind !== "preferences" && summary && (
            <PreferencesSummaryBox summary={summary} onChange={() => dispatch({ type: "showPreferences" })} />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
