import type { ReactNode } from "react"
import { cx } from "@/modules/common/components/ui/styles"

/**
 * Hero a tutta larghezza (CMS e hero predefinito): foto grande, occhiello in
 * maiuscoletto, titolo grande di peso medio, testo e pulsante.
 * Telefono: testo in basso su un velo sfumato; desktop: in basso a sinistra
 * (o centrato), senza velo. `tone="light"`: testo chiaro su foto scura.
 */
export default function HeroPanel({
  media,
  eyebrow,
  title,
  titleAs: Title = "h2",
  subtitle,
  action,
  align = "left",
  tone = "dark",
  testId,
}: {
  media: ReactNode
  eyebrow?: ReactNode
  title: ReactNode
  titleAs?: "h1" | "h2"
  subtitle?: ReactNode
  /** Pulsante (stile buttonStyles: "ink" su tono scuro, "inverse" su tono chiaro). */
  action?: ReactNode
  align?: "left" | "center"
  tone?: "dark" | "light"
  testId?: string
}) {
  const light = tone === "light"
  return (
    <section
      className="relative flex h-[560px] w-full flex-col justify-end overflow-hidden bg-brand-fog small:h-[min(72vh,640px)] small:min-h-[480px]"
      data-testid={testId}
    >
      <div className="absolute inset-0">{media}</div>
      <div
        className={cx(
          "relative z-1 flex flex-col gap-3.5 px-6 pb-8 pt-16 small:gap-4 small:bg-none small:px-16 small:pb-14",
          align === "center" ? "items-center text-center" : "items-start text-left",
          light
            ? "bg-gradient-to-t from-black/55 via-black/25 to-transparent"
            : "bg-gradient-to-t from-white/95 via-white/80 to-transparent"
        )}
      >
        {eyebrow && (
          <p
            className={cx(
              "text-caption font-medium uppercase tracking-eyebrow",
              light ? "text-white/90" : "text-brand-ink-soft"
            )}
          >
            {eyebrow}
          </p>
        )}
        <Title
          className={cx(
            "max-w-[14ch] text-display-sm font-medium small:max-w-[18ch] small:text-display",
            light ? "text-white" : "text-brand-ink"
          )}
        >
          {title}
        </Title>
        {subtitle && (
          <p className={cx("max-w-md text-[15px] leading-relaxed small:text-base", light ? "text-white/90" : "text-brand-ink-soft")}>
            {subtitle}
          </p>
        )}
        {action && <div className="mt-1.5">{action}</div>}
      </div>
    </section>
  )
}
