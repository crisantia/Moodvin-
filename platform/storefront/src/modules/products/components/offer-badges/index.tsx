import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import type { OfferBadge } from "@/lib/products/offer-badges"
import { convertToLocale } from "@/lib/util/money"
import { clx } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"

type Props = {
  badges: OfferBadge[]
  /** "ribbon": in alto a sinistra sull'immagine della scheda; "inline": accanto al prezzo. */
  variant?: "ribbon" | "inline"
  className?: string
}

/**
 * Etichette offerta ("3x2", "-20% nel carrello", "Da 3 pz: -20%"). Stessi
 * colori del badge sconto di SalePrice. Funziona sia lato server che client.
 * Da mostrare solo con l'interruttore "offer_badges" acceso.
 */
export default function OfferBadges({ badges, variant = "inline", className }: Props) {
  const t = useTranslations("product.offers")
  const locale = useLocale() as Locale
  if (!badges.length) return null

  const text = (badge: OfferBadge): { label: string; sr?: string } => {
    switch (badge.kind) {
      case "buyget":
        return badge.percent >= 100
          ? { label: t("buyGet", { total: badge.total, buy: badge.buy }), sr: t("buyGetSr", { total: badge.total, buy: badge.buy }) }
          : { label: t("buyGetPercent", { buy: badge.buy, get: badge.get, percent: badge.percent }) }
      case "percent":
        return { label: t("percent", { percent: badge.percent }) }
      case "fixed":
        return {
          label: t("fixed", {
            amount: convertToLocale({ amount: badge.amount, currency_code: badge.currencyCode, locale: LOCALE_TAGS[locale] }),
          }),
        }
      case "tier":
        return { label: t("tier", { min: badge.min, percent: badge.percent }) }
    }
  }

  return (
    <ul
      aria-label={t("label")}
      className={clx(
        "flex gap-1",
        variant === "ribbon" ? "pointer-events-none absolute left-0 top-2 z-[1] flex-col items-start" : "flex-wrap items-center",
        className
      )}
      data-testid="offer-badges"
    >
      {badges.map((badge) => {
        const { label, sr } = text(badge)
        return (
          <li
            key={badge.kind}
            className={clx(
              "leading-none tabular-nums",
              variant === "ribbon"
                ? // scheda prodotto: etichetta discreta, bianca, testo piccolo spaziato
                  clx(
                    "bg-white px-2 py-1.5 text-[10px] font-medium uppercase tracking-nav",
                    badge.kind === "tier" ? "text-brand-ink" : "text-brand-sale"
                  )
                : clx(
                    "rounded px-1.5 py-0.5 text-xs font-semibold text-white",
                    badge.kind === "tier" ? "bg-green-700" : "bg-red-600"
                  )
            )}
            data-kind={badge.kind}
          >
            {sr ? (
              <>
                <span aria-hidden>{label}</span>
                <span className="sr-only">{sr}</span>
              </>
            ) : (
              label
            )}
          </li>
        )
      })}
    </ul>
  )
}
