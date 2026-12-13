"use client"

import { updateRegion } from "@/lib/data/cart"
import { stripFirstSegment, type Locale } from "@/i18n/locales"
import { countryDisplayName } from "@/lib/i18n/preferences-summary"
import { useCountryCode } from "@/lib/i18n/country-context"
import { CountryOption } from "@/lib/regions/country-options"
import Flag from "@/modules/common/components/flag"
import Spinner from "@/modules/common/icons/spinner"
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"
import { ChevronUpDown } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"
import { usePathname } from "next/navigation"
import { useTransition } from "react"

/**
 * Selettore "Spedisci in": cambia paese, quindi region, valuta, IVA e spedizioni.
 * Il carrello passa alla nuova region (prezzi ricalcolati) e si resta sulla stessa pagina.
 * Non cambia la lingua: è una scelta separata (docs/12-multistore-multilingua.md).
 */
export default function CountrySelect({ options }: { options: CountryOption[] }) {
  const t = useTranslations("preferences")
  const countryCode = useCountryCode()
  const locale = useLocale()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()

  const current = options.find((option) => option.countryCode === countryCode.toLowerCase())

  if (!options.length || !current) {
    return null
  }

  const handleChange = (option: CountryOption) => {
    if (option.countryCode === current.countryCode) {
      return
    }
    startTransition(async () => {
      // Stessa pagina, stessa lingua: cambia solo il paese (cookie) e la region del carrello.
      await updateRegion(option.countryCode, stripFirstSegment(pathname, locale))
    })
  }

  return (
    <Listbox value={current} onChange={handleChange} by="countryCode" disabled={isPending}>
      <div className="relative flex items-center gap-2 text-sm">
        <span className="text-brand-muted" id="country-select-label">
          {t("shipToLabel")}
        </span>
        <ListboxButton
          aria-labelledby="country-select-label country-select-button"
          id="country-select-button"
          className="inline-flex h-11 items-center gap-2 border border-brand-line-strong bg-white px-3 text-brand-ink outline-none hover:border-brand-ink focus-visible:ring-2 focus-visible:ring-brand-aqua disabled:opacity-60"
          data-testid="country-select-button"
        >
          <Flag countryCode={current.countryCode} />
          <span>{countryDisplayName(current.countryCode, locale as Locale, current.label)}</span>
          <span className="text-brand-muted">· {current.currencyCode}</span>
          {isPending ? <Spinner /> : <ChevronUpDown className="text-ui-fg-muted" />}
        </ListboxButton>
        <ListboxOptions
          anchor="top start"
          className="z-50 mb-1 max-h-72 w-64 overflow-auto border border-brand-line-strong bg-white py-1 shadow-lg outline-none [--anchor-gap:4px]"
          data-testid="country-select-options"
        >
          {options.map((option) => (
            <ListboxOption
              key={option.countryCode}
              value={option}
              className={({ focus, selected }) =>
                clx(
                  "flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm",
                  focus && "bg-brand-paper",
                  selected && "font-medium"
                )
              }
              data-testid="country-select-option"
            >
              <Flag countryCode={option.countryCode} />
              <span className="flex-1">{countryDisplayName(option.countryCode, locale as Locale, option.label)}</span>
              <span className="text-xs text-ui-fg-muted">{option.currencyCode}</span>
            </ListboxOption>
          ))}
        </ListboxOptions>
      </div>
    </Listbox>
  )
}
