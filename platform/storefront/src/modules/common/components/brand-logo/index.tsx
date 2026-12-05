import { BRAND } from "@/lib/brand"
import { clx } from "@medusajs/ui"

/**
 * Logo Zampilo in SVG (tracciati, nessun font): nitido a ogni dimensione.
 * - variant "full": simbolo + nome; "mark": solo simbolo (favicon, spazi stretti)
 * - tone "color": su fondo chiaro; "light": su fondo scuro; "mono": un solo colore (currentColor)
 */
type Props = {
  variant?: "full" | "mark"
  tone?: "color" | "light" | "mono"
  className?: string
  title?: string
}

const TONES = {
  color: { drop: BRAND.colors.aqua, pad: BRAND.colors.ink, word: BRAND.colors.ink },
  light: { drop: BRAND.colors.aquaLight, pad: "#FFFFFF", word: "#FFFFFF" },
  mono: { drop: "currentColor", pad: "currentColor", word: "currentColor" },
} as const

function Mark({ drop, pad }: { drop: string; pad: string }) {
  return (
    <>
      <g fill={drop}>
        <path transform="rotate(-38 13.5 31)" d="M13.5 23.5C17.6 28.4 18.2 31.6 18.2 33.6A4.7 4.7 0 0 1 8.8 33.6C8.8 31.6 9.4 28.4 13.5 23.5Z" />
        <path transform="rotate(-14 24.5 20)" d="M24.5 11C29.3 16.8 30 20.6 30 23A5.5 5.5 0 0 1 19 23C19 20.6 19.7 16.8 24.5 11Z" />
        <path transform="rotate(14 39.5 20)" d="M39.5 11C44.3 16.8 45 20.6 45 23A5.5 5.5 0 0 1 34 23C34 20.6 34.7 16.8 39.5 11Z" />
        <path transform="rotate(38 50.5 31)" d="M50.5 23.5C54.6 28.4 55.2 31.6 55.2 33.6A4.7 4.7 0 0 1 45.8 33.6C45.8 31.6 46.4 28.4 50.5 23.5Z" />
      </g>
      <path
        fill={pad}
        d="M32 33.5C41.2 33.5 48.5 40.3 48.5 47.6C48.5 53.3 44.5 56.2 39.8 55.1C37.3 54.5 35 53.8 32 53.8C29 53.8 26.7 54.5 24.2 55.1C19.5 56.2 15.5 53.3 15.5 47.6C15.5 40.3 22.8 33.5 32 33.5Z"
      />
    </>
  )
}

function Wordmark({ word, dot }: { word: string; dot: string }) {
  return (
    <>
      <g fill="none" stroke={word} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M2.5 20.5H16.5L2.5 40H16.5" />
        <circle cx="34" cy="30.3" r="9.8" />
        <path d="M43.8 20.5V40" />
        <path d="M51.5 40V27.5A7 7 0 0 1 65.5 27.5V40M65.5 27.5A7 7 0 0 1 79.5 27.5V40" />
        <path d="M87 20.5V52" />
        <circle cx="96.8" cy="30.3" r="9.8" />
        <path d="M114.5 22V40" />
        <path d="M122.5 9V40" />
        <circle cx="140" cy="30.3" r="9.8" />
      </g>
      <circle cx="114.5" cy="10.5" r="3.6" fill={dot} />
    </>
  )
}

export default function BrandLogo({
  variant = "full",
  tone = "color",
  className,
  title = BRAND.name,
}: Props) {
  const colors = TONES[tone]

  if (variant === "mark") {
    return (
      <svg viewBox="0 0 64 64" role="img" aria-label={title} className={clx("h-8 w-8", className)}>
        <Mark drop={colors.drop} pad={colors.pad} />
      </svg>
    )
  }

  // Simbolo (64 unità) + spazio (14) + nome (152 unità scalato all'altezza del simbolo).
  return (
    <svg viewBox="0 0 236 64" role="img" aria-label={title} className={clx("h-8 w-auto", className)}>
      <Mark drop={colors.drop} pad={colors.pad} />
      <g transform="translate(78 4)">
        <Wordmark word={colors.word} dot={colors.drop} />
      </g>
    </svg>
  )
}
