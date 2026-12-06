"use client"

import { updateRegion } from "@/lib/data/cart"
import { stripFirstSegment } from "@/i18n/locales"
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
        <span className="text-ui-fg-muted" id="country-select-label">
          {t("shipToLabel")}
        </span>
        <ListboxButton
          aria-labelledby="country-select-label country-select-button"
          id="country-select-button"
          className="inline-flex items-center gap-2 rounded-md border border-ui-border-base bg-white px-3 py-1.5 text-ui-fg-base outline-none hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-neutral-300 disabled:opacity-60"
          data-testid="country-select-button"
        >
          <Flag countryCode={current.countryCode} />
          <span>{current.label}</span>
          <span className="text-ui-fg-muted">· {current.currencyCode}</span>
          {isPending ? <Spinner /> : <ChevronUpDown className="text-ui-fg-muted" />}
        </ListboxButton>
        <ListboxOptions
          anchor="top start"
          className="z-50 mb-1 max-h-72 w-64 overflow-auto rounded-lg border border-ui-border-base bg-white p-1 shadow-lg outline-none [--anchor-gap:4px]"
          data-testid="country-select-options"
        >
          {options.map((option) => (
            <ListboxOption
              key={option.countryCode}
              value={option}
              className={({ focus, selected }) =>
                clx(
                  "flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm",
                  focus && "bg-neutral-100",
                  selected && "font-medium"
                )
              }
              data-testid="country-select-option"
            >
              <Flag countryCode={option.countryCode} />
              <span className="flex-1">{option.label}</span>
              <span className="text-xs text-ui-fg-muted">{option.currencyCode}</span>
            </ListboxOption>
          ))}
        </ListboxOptions>
      </div>
    </Listbox>
  )
}
