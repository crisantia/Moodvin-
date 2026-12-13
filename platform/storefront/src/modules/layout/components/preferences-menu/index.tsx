"use client"

import type { Locale } from "@/i18n/locales"
import { CountryOption } from "@/lib/regions/country-options"
import { ChevronDownIcon } from "@/modules/common/icons/line-icons"
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react"
import { useTranslations } from "next-intl"
import PreferencesForm from "./preferences-form"
import { useCurrentPreferences } from "./use-preferences"
import { cx, navTextStyles } from "@/modules/common/components/ui/styles"

type Props = {
  countries: CountryOption[]
  locales: readonly Locale[]
}

/**
 * Pannello "Paese e lingua" nell'header desktop: un trigger testuale minimale
 * ("IT ⌄", codice della lingua) che apre il modulo condiviso. Sul telefono la
 * stessa scelta sta in fondo al menu (MobileMenu), non nell'header.
 */
export default function PreferencesMenu({ countries, locales }: Props) {
  const t = useTranslations("preferences")
  const { current, locale, summary } = useCurrentPreferences(countries)

  if (!current || !summary) {
    return null
  }

  return (
    <Popover className="relative">
      <PopoverButton
        aria-label={t("triggerLabel", { country: summary.country, language: summary.language })}
        className={cx(navTextStyles, "gap-1 uppercase tracking-nav")}
        data-testid="preferences-button"
      >
        <span aria-hidden="true">{locale}</span>
        <ChevronDownIcon />
      </PopoverButton>
      <PopoverPanel
        anchor="bottom end"
        className="z-50 w-80 border border-brand-line bg-white p-5 shadow-[0_12px_32px_-12px_rgba(18,38,58,0.18)] outline-none [--anchor-gap:8px]"
        data-testid="preferences-panel"
      >
        {({ close }) => (
          <PreferencesForm
            countries={countries}
            locales={locales}
            current={current}
            locale={locale}
            onDone={close}
          />
        )}
      </PopoverPanel>
    </Popover>
  )
}
