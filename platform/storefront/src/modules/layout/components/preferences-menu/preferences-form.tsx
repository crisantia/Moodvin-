"use client"

import { LOCALE_LABELS, stripFirstSegment, suggestedLocaleForCountry, type Locale } from "@/i18n/locales"
import { updatePreferences } from "@/lib/data/cart"
import { countryDisplayName } from "@/lib/i18n/preferences-summary"
import { CountryOption } from "@/lib/regions/country-options"
import Flag from "@/modules/common/components/flag"
import Spinner from "@/modules/common/icons/spinner"
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"
import { ChevronUpDown } from "@medusajs/icons"
import { useTranslations } from "next-intl"
import { usePathname } from "next/navigation"
import { useId, useState, useTransition } from "react"
import { buttonStyles, capsLabelStyles, cx } from "@/modules/common/components/ui/styles"

export type PreferencesFormProps = {
  countries: CountryOption[]
  locales: readonly Locale[]
  current: CountryOption
  locale: Locale
  onDone: () => void
  /**
   * Elenco dei paesi dentro il flusso della pagina invece che in un popover
   * ancorato (portal). Serve dentro un dialog modale (menu mobile), dove un
   * portal fuori dal dialog verrebbe chiuso o reso inerte dal focus trap.
   */
  inlineOptions?: boolean
  /** Titolo "Paese e lingua" in testa (già presente nel menu mobile). */
  showTitle?: boolean
}

/**
 * Modulo "Spedisci in · Lingua · Valuta", condiviso tra il pannello dell'header
 * (desktop) e il menu mobile. Paese: region, valuta, IVA, spedizioni (cookie).
 * Lingua: testi (URL). Valuta: solo lettura, dalla region del paese.
 * Scegliendo un paese si propone la sua lingua, finché il cliente non sceglie
 * la lingua a mano. Un solo Salva applica tutto (docs/12-multistore-multilingua.md).
 */
export default function PreferencesForm({
  countries,
  locales,
  current,
  locale,
  onDone,
  inlineOptions = false,
  showTitle = true,
}: PreferencesFormProps) {
  const t = useTranslations("preferences")
  const pathname = usePathname()
  const id = useId()
  const [country, setCountry] = useState(current)
  const [language, setLanguage] = useState<Locale>(locale)
  const [languageTouched, setLanguageTouched] = useState(false)
  const [isPending, startTransition] = useTransition()

  const changed = country.countryCode !== current.countryCode || language !== locale
  const name = (option: CountryOption) => countryDisplayName(option.countryCode, locale, option.label)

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

  const labelId = `${id}-country-label`
  const buttonId = `${id}-country-button`

  return (
    <div className="flex flex-col gap-5 text-sm text-brand-ink">
      {showTitle && <p className={capsLabelStyles}>{t("title")}</p>}

      <Listbox value={country} onChange={handleCountry} by="countryCode" disabled={isPending}>
        <div className="relative flex flex-col gap-2">
          <span className="text-xs text-brand-muted" id={labelId}>
            {t("shipTo")}
          </span>
          <ListboxButton
            aria-labelledby={`${labelId} ${buttonId}`}
            id={buttonId}
            className="flex h-12 w-full items-center gap-2 border border-brand-line-strong bg-white px-3 text-left outline-none hover:border-brand-ink focus-visible:ring-2 focus-visible:ring-brand-aqua"
            data-testid="preferences-country-button"
          >
            <Flag countryCode={country.countryCode} />
            <span className="flex-1">{name(country)}</span>
            <ChevronUpDown className="text-brand-muted" />
          </ListboxButton>
          <ListboxOptions
            anchor={inlineOptions ? undefined : "bottom start"}
            className={cx(
              "z-[60] max-h-64 overflow-auto border border-brand-line-strong bg-white py-1 outline-none",
              inlineOptions ? "w-full" : "w-[var(--button-width)] shadow-lg [--anchor-gap:4px]"
            )}
          >
            {countries.map((option) => (
              <ListboxOption
                key={option.countryCode}
                value={option}
                className={({ focus, selected }) =>
                  cx(
                    "flex min-h-11 cursor-pointer items-center gap-2 px-3",
                    focus && "bg-brand-paper",
                    selected && "font-medium"
                  )
                }
                data-testid="preferences-country-option"
              >
                <Flag countryCode={option.countryCode} />
                <span className="flex-1">{name(option)}</span>
                <span className="text-xs text-brand-muted">{option.currencyCode}</span>
              </ListboxOption>
            ))}
          </ListboxOptions>
        </div>
      </Listbox>

      <fieldset className="flex flex-col" disabled={isPending}>
        <legend className="mb-2 text-xs text-brand-muted">{t("language")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {locales.map((code) => (
            <label
              key={code}
              className={cx(
                "flex h-11 cursor-pointer items-center border px-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-aqua",
                code === language ? "border-brand-ink font-medium" : "border-brand-line-strong hover:border-brand-muted"
              )}
            >
              <input
                type="radio"
                name={`${id}-language`}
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
        <span className="text-xs text-brand-muted">{t("currency")}</span>
        <span className="font-medium" data-testid="preferences-currency">
          {country.currencyCode}
        </span>
        <span className="text-xs text-brand-muted">{t("currencyHint")}</span>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={isPending}
        className={buttonStyles({ fullWidth: true })}
        data-testid="preferences-save"
      >
        {isPending && <Spinner />}
        {isPending ? t("saving") : t("save")}
      </button>
    </div>
  )
}
