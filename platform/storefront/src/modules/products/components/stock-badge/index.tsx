"use client"

import type { StockStatus } from "@/lib/products/variant-selection"
import { clx } from "@medusajs/ui"
import { useTranslations } from "next-intl"

/** Disponibilità: pallino colorato + testo (il colore non è l'unico segnale). */
export default function StockBadge({ status, className }: { status: StockStatus; className?: string }) {
  const t = useTranslations("product")
  const { dot, text, label } = {
    in_stock: { dot: "bg-emerald-500", text: "text-emerald-700", label: t("inStock") },
    low: { dot: "bg-amber-500", text: "text-amber-700", label: status.kind === "low" ? t("lowStock", { count: status.count }) : "" },
    out: { dot: "bg-neutral-400", text: "text-ui-fg-muted", label: t("outOfStock") },
  }[status.kind]

  return (
    <span className={clx("inline-flex items-center gap-1.5 text-sm", text, className)} data-testid="stock-badge">
      <span className={clx("size-2 shrink-0 rounded-full", dot)} aria-hidden />
      {label}
    </span>
  )
}
