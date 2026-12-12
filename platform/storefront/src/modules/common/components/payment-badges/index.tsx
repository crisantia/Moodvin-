import type { PaymentBadge } from "@/lib/payments/methods"
import { clx } from "@medusajs/ui"
import type { ReactNode } from "react"

/**
 * Loghi dei metodi di pagamento accettati (marchi semplificati, solo SVG inline:
 * niente immagini esterne né richieste di rete). Senza hook: va bene sia nei
 * componenti server sia in quelli client.
 */

const NAMES: Record<PaymentBadge, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  maestro: "Maestro",
  klarna: "Klarna",
  applepay: "Apple Pay",
  googlepay: "Google Pay",
  paypal: "PayPal",
}

const Frame = ({ fill = "#fff", children }: { fill?: string; children: ReactNode }) => (
  <svg viewBox="0 0 38 24" width="38" height="24" aria-hidden="true" focusable="false">
    <rect x="0.5" y="0.5" width="37" height="23" rx="3.5" fill={fill} stroke="#D9D9D9" />
    {children}
  </svg>
)

const Circles = ({ left, right, middle }: { left: string; right: string; middle: string }) => (
  <>
    <circle cx="15" cy="12" r="7" fill={left} />
    <circle cx="23" cy="12" r="7" fill={right} />
    <path d="M19 6.4a7 7 0 0 1 0 11.2a7 7 0 0 1 0-11.2z" fill={middle} />
  </>
)

const Wordmark = ({ children, fill, size = 8, italic = false }: { children: ReactNode; fill: string; size?: number; italic?: boolean }) => (
  <text
    x="19"
    y="12"
    textAnchor="middle"
    dominantBaseline="central"
    fontFamily="Arial, Helvetica, sans-serif"
    fontWeight="700"
    fontStyle={italic ? "italic" : "normal"}
    fontSize={size}
    fill={fill}
  >
    {children}
  </text>
)

const LOGOS: Record<PaymentBadge, ReactNode> = {
  visa: (
    <Frame>
      <Wordmark fill="#1A1F71" size={10} italic>
        VISA
      </Wordmark>
    </Frame>
  ),
  mastercard: (
    <Frame>
      <Circles left="#EB001B" right="#F79E1B" middle="#FF5F00" />
    </Frame>
  ),
  maestro: (
    <Frame>
      <Circles left="#EB001B" right="#00A2E5" middle="#7375CF" />
    </Frame>
  ),
  amex: (
    <Frame fill="#2E77BC">
      <Wordmark fill="#fff" size={8}>
        AMEX
      </Wordmark>
    </Frame>
  ),
  klarna: (
    <Frame fill="#FFB3C7">
      <Wordmark fill="#0B051D" size={8}>
        Klarna.
      </Wordmark>
    </Frame>
  ),
  applepay: (
    <Frame>
      <Wordmark fill="#000" size={6.5}>
        Apple Pay
      </Wordmark>
    </Frame>
  ),
  googlepay: (
    <Frame>
      <Wordmark fill="#5F6368" size={6.5}>
        <tspan fill="#4285F4">G</tspan> Pay
      </Wordmark>
    </Frame>
  ),
  paypal: (
    <Frame>
      <Wordmark fill="#003087" size={7.5} italic>
        Pay<tspan fill="#009CDE">Pal</tspan>
      </Wordmark>
    </Frame>
  ),
}

type PaymentBadgesProps = {
  badges: readonly PaymentBadge[]
  /** Nome accessibile della lista, es. "Metodi di pagamento accettati". */
  label: string
  className?: string
}

const PaymentBadges = ({ badges, label, className }: PaymentBadgesProps) => {
  if (!badges.length) return null
  return (
    <ul aria-label={label} className={clx("flex flex-wrap items-center gap-1.5", className)} data-testid="payment-badges">
      {badges.map((badge) => (
        <li key={badge} title={NAMES[badge]} className="flex shrink-0">
          {LOGOS[badge]}
          <span className="sr-only">{NAMES[badge]}</span>
        </li>
      ))}
    </ul>
  )
}

export default PaymentBadges
