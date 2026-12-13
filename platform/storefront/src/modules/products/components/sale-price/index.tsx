import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { discountInfo } from "@/lib/products/discount"
import { convertToLocale } from "@/lib/util/money"
import { cx } from "@/modules/common/components/ui/styles"
import { clx } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"

type Props = {
  /** Prezzo mostrato (già IVA inclusa o esclusa secondo il negozio). */
  amount: number
  /** Prezzo di listino nelle stesse unità, null se non c'è. */
  original: number | null
  /** Prezzo più basso dei 30 giorni precedenti, nelle stesse unità (null se manca). */
  lowestPrior?: number | null
  currencyCode: string
  /** Consumatori (B2C): lo sconto si calcola sul prezzo più basso dei 30 giorni (Omnibus). */
  omnibus: boolean
  /** "Da X €" per i prodotti con prezzi diversi tra le varianti. */
  formatAmount?: (formatted: string) => string
  size?: "lg" | "md" | "sm"
  /** Solo prezzo e badge (barra fissa su mobile). */
  compact?: boolean
  /**
   * "card": schede prodotto (griglie, caroselli), stile minimale: prezzo in
   * corallo scuro, "-25%" come testo, riferimento barrato con la sua etichetta
   * (Omnibus) su una riga piccola; niente "Risparmi" né prezzo consigliato.
   */
  variant?: "default" | "card"
  testId?: string
}

/**
 * Prezzo con sconto in stile Amazon: badge "-25%", prezzo attuale in evidenza,
 * prezzo di riferimento barrato con la sua etichetta e "Risparmi X €".
 * Nel B2C il riferimento è il prezzo più basso dei 30 giorni precedenti
 * (direttiva Omnibus, art. 17-bis Codice del consumo): se non è più alto del
 * prezzo attuale lo sconto non si annuncia. Funziona sia lato server che client.
 */
export default function SalePrice({
  amount,
  original,
  lowestPrior,
  currencyCode,
  omnibus,
  formatAmount = (s) => s,
  size = "md",
  compact,
  testId,
  variant = "default",
}: Props) {
  const t = useTranslations("product.sale")
  const locale = useLocale() as Locale
  const format = (value: number) => convertToLocale({ amount: value, currency_code: currencyCode, locale: LOCALE_TAGS[locale] })

  const discount = discountInfo({ current: amount, original, lowestPrior, omnibus })
  const showList = discount?.source === "lowest30" && original != null && original - discount.reference >= 0.005

  if (variant === "card") {
    return (
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={cx(
              "text-nav font-medium tabular-nums small:text-sm",
              discount ? "text-brand-sale" : "text-brand-ink"
            )}
            data-testid={testId}
            data-value={amount}
          >
            {formatAmount(format(amount))}
          </span>
          {discount && (
            <span className="text-xs font-medium tabular-nums text-brand-sale" data-testid="discount-badge">
              <span aria-hidden>{t("badge", { percent: discount.percent })}</span>
              <span className="sr-only">{t("discountSr", { percent: discount.percent })}</span>
            </span>
          )}
        </div>
        {discount && (
          <span className="text-caption leading-snug text-brand-muted">
            {discount.source === "lowest30" ? t("lowest30") : omnibus ? t("listPrice") : t("previous")}{" "}
            <s className="tabular-nums" data-testid="reference-price" data-value={discount.reference}>
              {format(discount.reference)}
            </s>
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {discount && (
          <span
            className={clx(
              "rounded bg-red-600 px-1.5 py-0.5 font-semibold leading-none text-white tabular-nums",
              size === "lg" && !compact ? "text-sm" : "text-xs"
            )}
            data-testid="discount-badge"
          >
            <span aria-hidden>{t("badge", { percent: discount.percent })}</span>
            <span className="sr-only">{t("discountSr", { percent: discount.percent })}</span>
          </span>
        )}
        <span
          className={clx(
            "font-semibold tabular-nums",
            discount ? "text-red-700" : "text-ui-fg-base",
            compact ? "text-lg" : size === "lg" ? "text-2xl" : size === "md" ? "text-lg" : "text-base"
          )}
          data-testid={testId}
          data-value={amount}
        >
          {formatAmount(format(amount))}
        </span>
      </div>
      {discount && !compact && (
        <div className={clx("flex flex-col text-ui-fg-muted", size === "lg" ? "text-sm" : "text-[0.7rem] leading-tight")}>
          <span>
            {discount.source === "lowest30" ? t("lowest30") : omnibus ? t("listPrice") : t("previous")}{" "}
            <s className="tabular-nums" data-testid="reference-price" data-value={discount.reference}>
              {format(discount.reference)}
            </s>
          </span>
          {showList && (
            <span>
              {t("listPrice")}{" "}
              <s className="tabular-nums" data-testid="list-price">
                {format(original as number)}
              </s>
            </span>
          )}
          <span className="font-medium text-red-700" data-testid="savings">
            {t("save", { amount: format(discount.savings), percent: discount.percent })}
          </span>
        </div>
      )}
    </div>
  )
}
