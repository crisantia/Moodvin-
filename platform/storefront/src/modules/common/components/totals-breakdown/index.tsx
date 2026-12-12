"use client"

import { LOCALE_TAGS, type Locale } from "@/i18n/locales"
import { totalsBreakdown, type TotalsLike } from "@/lib/checkout/totals"
import { taxModeForStore } from "@/lib/products/tax-display"
import { usePublicStore } from "@/lib/stores/public-store"
import { convertToLocale } from "@/lib/util/money"
import Divider from "@/modules/common/components/divider"
import { Text } from "@medusajs/ui"
import { useLocale, useTranslations } from "next-intl"

const TEST_IDS: Record<string, string> = {
  subtotal: "cart-item-subtotal",
  subtotalNet: "cart-item-subtotal",
  discount: "cart-discount",
  shipping: "cart-shipping",
  vat: "cart-taxes",
  giftCard: "cart-gift-card-amount",
}

/**
 * Totali di carrello, checkout e ordine (lib/checkout/totals.ts): IVA inclusa
 * per i privati, IVA esclusa più riga IVA per le aziende.
 */
export default function TotalsBreakdown({
  totals,
  currencyCode,
  loading = false,
}: {
  totals: TotalsLike
  currencyCode: string
  loading?: boolean
}) {
  const t = useTranslations("cart.totals")
  const moneyLocale = LOCALE_TAGS[useLocale() as Locale]
  const breakdown = totalsBreakdown(totals, taxModeForStore(usePublicStore().id))
  const format = (amount: number) => convertToLocale({ locale: moneyLocale, amount, currency_code: currencyCode })
  const skeleton = <div className="w-28 h-6 mt-[3px] bg-neutral-200 rounded-full animate-pulse" />

  return (
    <div>
      <div className="flex flex-col gap-y-2 txt-medium text-ui-fg-subtle">
        {breakdown.lines.map((line) => (
          <div key={line.key} className="flex items-center justify-between">
            <Text>{t(line.key)}</Text>
            <Text
              className={line.negative ? "text-ui-fg-interactive" : undefined}
              data-testid={TEST_IDS[line.key]}
              data-value={line.amount}
            >
              {line.negative ? "- " : ""}
              {format(line.amount)}
            </Text>
          </div>
        ))}
      </div>
      <Divider className="my-2" />
      <div className="flex items-center justify-between text-ui-fg-base txt-medium">
        <Text className="font-medium">{t("total")}</Text>
        {loading ? (
          skeleton
        ) : (
          <Text className="txt-xlarge-plus" data-testid="cart-total" data-value={breakdown.total}>
            {format(breakdown.total)}
          </Text>
        )}
      </div>
      {breakdown.vatIncluded != null && (
        <div className="mb-2 flex items-center justify-between text-xs text-ui-fg-muted">
          {/* Medusa calcola l'IVA solo dopo l'indirizzo: prima i prezzi la includono già,
              ma l'importo sarebbe 0, quindi si mostra solo "IVA inclusa". */}
          {breakdown.vatIncluded > 0 ? (
            <>
              <Text className="text-xs">{t("vatIncluded")}</Text>
              <Text className="text-xs" data-testid="cart-taxes" data-value={breakdown.vatIncluded}>
                {format(breakdown.vatIncluded)}
              </Text>
            </>
          ) : (
            <Text className="text-xs">{t("vatIncludedPending")}</Text>
          )}
        </div>
      )}
    </div>
  )
}
