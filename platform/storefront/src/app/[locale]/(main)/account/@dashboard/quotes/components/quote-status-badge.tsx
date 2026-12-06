"use client"

import { StatusBadge } from "@medusajs/ui"
import { useTranslations } from "next-intl"

const STATUSES = [
  "accepted",
  "customer_rejected",
  "merchant_rejected",
  "pending_merchant",
  "pending_customer",
] as const

type QuoteStatus = (typeof STATUSES)[number]

const isQuoteStatus = (status: string): status is QuoteStatus =>
  (STATUSES as readonly string[]).includes(status)

const StatusColors: Record<string, "green" | "orange" | "red" | "blue"> = {
  accepted: "green",
  customer_rejected: "red",
  merchant_rejected: "red",
  pending_merchant: "orange",
  pending_customer: "orange",
}

export default function QuoteStatusBadge({ status }: { status: string }) {
  const t = useTranslations("account")

  return (
    <StatusBadge color={StatusColors[status]}>
      {isQuoteStatus(status) ? t(`quotes.status.${status}`) : status}
    </StatusBadge>
  )
}
