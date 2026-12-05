"use client"

import { updatePreferences } from "@/lib/data/cart"
import { LOCALE_LABELS, stripFirstSegment, suggestedLocaleForCountry, type Locale } from "@/i18n/locales"
import { useCountryCode } from "@/lib/i18n/country-context"
import { CountryOption } from "@/lib/regions/country-options"
import Flag from "@/modules/common/components/flag"
import Spinner from "@/modules/common/icons/spinner"
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Popover,
  PopoverButton,
  PopoverPanel,
} from "@headlessui/react"
import { ChevronUpDown } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"
import { usePathname } from "next/navigation"
import { useState, useTransition } from "react"

type Props = {
  countries: CountryOption[]
  locales: readonly Locale[]
}

/**
 * Pannello "Spedisci in · Lingua · Valuta" nell'header (stile marketplace).
 * - Paese: decide region, valuta, IVA e spedizioni (cookie).
 * - Lingua: decide i testi (URL). Senza bandiere: una lingua non è un paese.
 * - Valuta: solo lettura, viene dalla region del paese scelto.
 * Scegliendo un paese si propone la sua lingua, finché il cliente non sceglie
 * la lingua a mano. Un solo Salva applica tutto (docs/12-multistore-multilingua.md).
 */
export default function PreferencesMenu({ countries, locales }: Props) {
  const t = useTranslations("preferences")
  const locale = useLocale() as Locale
  const countryCode = useCountryCode()
  const current = countries.find((c) => c.countryCode === countryCode.toLowerCase()) ?? countries[0]

  if (!current) {
    return null
  }

  return (
    <Popover className="relative">
      <PopoverButton
        aria-label={t("button")}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ui-fg-base outline-none hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-300"
        data-testid="preferences-button"
      >
        <Flag countryCode={current.countryCode} />
        <span className="hidden small:inline uppercase">
          {locale} · {current.currencyCode}
        </span>
      </PopoverButton>
      <PopoverPanel
        anchor="bottom end"
        className="z-50 w-80 rounded-lg border border-ui-border-base bg-white p-4 shadow-lg outline-none [--anchor-gap:8px]"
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

function PreferencesForm({
  countries,
  locales,
  current,
  locale,
  onDone,
}: Props & { current: CountryOption; locale: Locale; onDone: () => void }) {
  const t = useTranslations("preferences")
  const pathname = usePathname()
  const [country, setCountry] = useState(current)
  const [language, setLanguage] = useState<Locale>(locale)
  const [languageTouched, setLanguageTouched] = useState(false)
  const [isPending, startTransition] = useTransition()

  const changed = country.countryCode !== current.countryCode || language !== locale

  const handleCountry = (option: CountryOption) => {
    setCountry(option)
    if (!languageTouched) {
      setLanguage(suggestedLocaleForCountry(option.countryCode, locales) ?? language)
    }
  }

  const handleSave = () => {
    if (!changed) {
      onDone()
      return
    }
    startTransition(async () => {
      await updatePreferences({
        countryCode: country.countryCode,
        locale: language,
        currentPath: stripFirstSegment(pathname, locale),
      })
    })
  }

  return (
    <div className="flex flex-col gap-4 text-sm">
      <p className="text-base font-medium text-ui-fg-base">{t("title")}</p>

      <Listbox value={country} onChange={handleCountry} by="countryCode" disabled={isPending}>
        <div className="flex flex-col gap-1.5">
          <span className="text-ui-fg-muted" id="pref-country-label">
            {t("shipTo")}
          </span>
          <ListboxButton
            aria-labelledby="pref-country-label pref-country-button"
            id="pref-country-button"
            className="flex w-full items-center gap-2 rounded-md border border-ui-border-base px-3 py-2 text-left outline-none hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-neutral-300"
            data-testid="preferences-country-button"
          >
            <Flag countryCode={country.countryCode} />
            <span className="flex-1">{country.label}</span>
            <ChevronUpDown className="text-ui-fg-muted" />
          </ListboxButton>
          <ListboxOptions
            anchor="bottom start"
            className="z-[60] max-h-64 w-[var(--button-width)] overflow-auto rounded-lg border border-ui-border-base bg-white p-1 shadow-lg outline-none [--anchor-gap:4px]"
          >
            {countries.map((option) => (
              <ListboxOption
                key={option.countryCode}
                value={option}
                className={({ focus, selected }) =>
                  clx(
                    "flex cursor-pointer items-center gap-2 rounded-md px-3 py-2",
                    focus && "bg-neutral-100",
                    selected && "font-medium"
                  )
                }
                data-testid="preferences-country-option"
              >
                <Flag countryCode={option.countryCode} />
                <span className="flex-1">{option.label}</span>
                <span className="text-xs text-ui-fg-muted">{option.currencyCode}</span>
              </ListboxOption>
            ))}
          </ListboxOptions>
        </div>
      </Listbox>

      <fieldset className="flex flex-col gap-1.5" disabled={isPending}>
        <legend className="mb-1.5 text-ui-fg-muted">{t("language")}</legend>
        <div className="grid grid-cols-2 gap-1.5">
          {locales.map((code) => (
            <label
              key={code}
              className={clx(
                "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-300",
                code === language ? "border-ui-fg-base font-medium" : "border-ui-border-base hover:bg-neutral-50"
              )}
            >
              <input
                type="radio"
                name="preferences-language"
                value={code}
                checked={code === language}
                onChange={() => {
                  setLanguage(code)
                  setLanguageTouched(true)
                }}
                className="sr-only"
                data-testid={`preferences-language-${code}`}
              />
              <span lang={code}>{LOCALE_LABELS[code]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1">
        <span className="text-ui-fg-muted">{t("currency")}</span>
        <span className="font-medium" data-testid="preferences-currency">
          {country.currencyCode}
        </span>
        <span className="text-xs text-ui-fg-muted">{t("currencyHint")}</span>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={isPending}
        className="inline-flex items-center justify-center gap-2 rounded-md bg-ui-fg-base px-4 py-2 font-medium text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-neutral-300 disabled:opacity-60"
        data-testid="preferences-save"
      >
        {isPending && <Spinner />}
        {isPending ? t("saving") : t("save")}
      </button>
    </div>
  )
}
