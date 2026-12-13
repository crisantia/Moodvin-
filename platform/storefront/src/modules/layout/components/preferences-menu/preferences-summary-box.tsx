"use client"

import { formatPreferencesSummary, type PreferencesSummary } from "@/lib/i18n/preferences-summary"
import { capsLabelStyles, cx, focusRing } from "@/modules/common/components/ui/styles"
import { useTranslations } from "next-intl"

/**
 * Riquadro "Paese e lingua" in fondo al menu mobile: "Italia · Italiano · €"
 * e "Cambia", che apre il modulo delle preferenze.
 */
export default function PreferencesSummaryBox({
  summary,
  onChange,
}: {
  summary: PreferencesSummary
  onChange: () => void
}) {
  const t = useTranslations("preferences")
  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-t border-brand-line bg-brand-paper px-6 pb-7 pt-4">
      <span className={cx(capsLabelStyles, "text-brand-ink-soft")} aria-hidden="true">
        {t("title")}
      </span>
      <button
        type="button"
        onClick={onChange}
        aria-label={t("triggerLabel", { country: summary.country, language: summary.language })}
        className={cx(
          "flex h-12 w-full items-center justify-between gap-3 border border-brand-line-strong bg-white px-4 text-left text-sm text-brand-ink hover:border-brand-ink",
          focusRing
        )}
        data-testid="mobile-menu-preferences"
      >
        <span className="truncate">{formatPreferencesSummary(summary)}</span>
        <span className="shrink-0 text-nav text-brand-ink-soft underline underline-offset-4">{t("change")}</span>
      </button>
    </div>
  )
}
