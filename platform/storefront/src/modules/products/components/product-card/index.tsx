import type { OfferBadge } from "@/lib/products/offer-badges"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { cx, focusRing } from "@/modules/common/components/ui/styles"
import OfferBadges from "@/modules/products/components/offer-badges"
import SalePrice from "@/modules/products/components/sale-price"
import Thumbnail from "@/modules/products/components/thumbnail"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"

export type ProductCardPrice = {
  amount: number
  original: number | null
  lowestPrior: number | null
  currencyCode: string
  /** B2C: sconto calcolato sul prezzo più basso dei 30 giorni (Omnibus). */
  omnibus: boolean
  taxIncluded: boolean
  /** "Da X €" per i prodotti con prezzi diversi tra le varianti. */
  formatAmount?: (formatted: string) => string
  /** Testo al posto del prezzo (es. fascia "10,00 € - 20,00 €" senza sconto). */
  label?: string
}

export type ProductCardStock = { kind: "in_stock" | "low" | "out"; label: string }

export type ProductCardProps = {
  href: string
  title: string
  subtitle?: string | null
  thumbnail?: string | null
  images?: { url?: string | null }[] | null
  price?: ProductCardPrice
  badges?: OfferBadge[]
  /** Disponibilità (assente nei risultati di ricerca). */
  stock?: ProductCardStock
  /** Azione sull'immagine (es. aggiunta rapida al carrello, componente client). */
  action?: ReactNode
  /** Griglia a tutta larghezza sul telefono: il testo rientra di 12px dal bordo. */
  bleed?: boolean
}

/**
 * Scheda prodotto minimale (presentazione pura, senza dati): immagine 4:5 su
 * grigio chiarissimo, nome, prezzo (in saldo: corallo scuro e riferimento
 * barrato), IVA; la disponibilità si vede solo se scarsa o esaurita.
 * I dati li prepara ProductPreview (server).
 */
export default function ProductCard({
  href,
  title,
  subtitle,
  thumbnail,
  images,
  price,
  badges = [],
  stock,
  action,
  bleed,
}: ProductCardProps) {
  const t = useTranslations("product")
  const showStock = !!stock && stock.kind !== "in_stock"

  return (
    <LocalizedClientLink href={href} className={cx("group block h-full", focusRing)}>
      <div data-testid="product-wrapper" className="relative flex h-full w-full flex-col">
        <div className="relative">
          <Thumbnail thumbnail={thumbnail} images={images} alt={title} size="card" />
          <OfferBadges badges={badges} variant="ribbon" />
          {action && <div className="absolute bottom-1 right-1">{action}</div>}
        </div>
        <div className={cx("flex flex-1 flex-col gap-1 pt-3", bleed && "px-3 small:px-0")}>
          {subtitle && <p className="text-caption uppercase tracking-nav text-brand-muted">{subtitle}</p>}
          <p className="line-clamp-2 text-nav text-brand-ink small:text-sm" title={title} data-testid="product-title">
            {title}
          </p>
          {/* mt-auto: prezzo e disponibilità sempre in fondo, allineati tra le schede. */}
          <div className="mt-auto flex flex-col gap-0.5 pt-1">
            {price?.label && (
              <span className="text-nav font-medium tabular-nums text-brand-ink small:text-sm" data-testid="price">
                {price.label}
              </span>
            )}
            {price && !price.label && (
              <SalePrice
                formatAmount={price.formatAmount}
                amount={price.amount}
                original={price.original}
                lowestPrior={price.lowestPrior}
                currencyCode={price.currencyCode}
                omnibus={price.omnibus}
                variant="card"
                testId="price"
              />
            )}
            <p className="flex items-center gap-1.5 text-caption text-brand-muted">
              {price && <span>{price.taxIncluded ? t("taxIncluded") : t("taxExcluded")}</span>}
              {price && showStock && <span aria-hidden>·</span>}
              {stock && (
                <span
                  className={cx(!showStock && "sr-only", stock.kind === "low" && "text-brand-sale", stock.kind === "out" && "text-brand-ink-soft")}
                  data-testid="product-stock"
                  data-kind={stock.kind}
                >
                  {stock.label}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
    </LocalizedClientLink>
  )
}
