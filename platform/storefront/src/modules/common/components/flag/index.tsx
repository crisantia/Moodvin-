import { clx } from "@medusajs/ui"
import type { ReactElement } from "react"

/**
 * Bandiere in SVG per i paesi in cui si vende. Le emoji delle bandiere non si
 * vedono su Windows (mostrano due lettere), quindi si disegnano qui.
 * Paese senza bandiera disegnata: etichetta con il codice ISO.
 */
const tricolorV = (a: string, b: string, c: string) => (
  <>
    <rect width="10" height="20" fill={a} />
    <rect x="10" width="10" height="20" fill={b} />
    <rect x="20" width="10" height="20" fill={c} />
  </>
)
const tricolorH = (a: string, b: string, c: string) => (
  <>
    <rect width="30" height="6.67" fill={a} />
    <rect y="6.67" width="30" height="6.67" fill={b} />
    <rect y="13.33" width="30" height="6.67" fill={c} />
  </>
)
const nordic = (field: string, cross: string) => (
  <>
    <rect width="30" height="20" fill={field} />
    <rect x="9" width="4" height="20" fill={cross} />
    <rect y="8" width="30" height="4" fill={cross} />
  </>
)

const FLAGS: Record<string, ReactElement> = {
  it: tricolorV("#009246", "#FFFFFF", "#CE2B37"),
  fr: tricolorV("#0055A4", "#FFFFFF", "#EF4135"),
  de: tricolorH("#000000", "#DD0000", "#FFCE00"),
  es: (
    <>
      <rect width="30" height="20" fill="#AA151B" />
      <rect y="5" width="30" height="10" fill="#F1BF00" />
    </>
  ),
  dk: nordic("#C8102E", "#FFFFFF"),
  se: nordic("#006AA7", "#FECC00"),
  gb: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0 30 20M30 0 0 20" stroke="#FFFFFF" strokeWidth="4" />
      <path d="M0 0 30 20M30 0 0 20" stroke="#C8102E" strokeWidth="1.6" />
      <path d="M15 0V20M0 10H30" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M15 0V20M0 10H30" stroke="#C8102E" strokeWidth="3.6" />
    </>
  ),
}

export default function Flag({ countryCode, className }: { countryCode: string; className?: string }) {
  const code = countryCode.toLowerCase()
  const flag = FLAGS[code]

  if (!flag) {
    return (
      <span
        aria-hidden="true"
        className={clx(
          "inline-flex h-4 w-6 items-center justify-center rounded-sm bg-neutral-200 text-[9px] font-semibold uppercase text-neutral-700",
          className
        )}
      >
        {code}
      </span>
    )
  }

  return (
    <svg
      viewBox="0 0 30 20"
      aria-hidden="true"
      className={clx("h-4 w-6 rounded-sm ring-1 ring-black/10", className)}
    >
      {flag}
    </svg>
  )
}
