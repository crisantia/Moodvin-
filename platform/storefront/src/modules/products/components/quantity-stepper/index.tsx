"use client"

import { MinusMini, PlusMini } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import { useTranslations } from "next-intl"

type QuantityStepperProps = {
  value: number
  onChange: (value: number) => void
  min?: number
  max: number
  /** Nome accessibile del campo, es. "Quantità per Purple / 256 GB". */
  label: string
  /** Nome del campo nel form (invio senza JavaScript). */
  name?: string
  disabled?: boolean
  className?: string
  "data-testid"?: string
}

/**
 * Selettore di quantità − / + controllato, con pulsanti da 40px (tocco comodo
 * su mobile). Frecce su/giù: ±1, con Maiusc: ±10. Valore sempre tra min e max.
 */
export default function QuantityStepper({
  value,
  onChange,
  min = 0,
  max,
  label,
  name,
  disabled,
  className,
  "data-testid": dataTestId,
}: QuantityStepperProps) {
  const t = useTranslations("product")
  const clamp = (n: number) => Math.min(Math.max(Number.isFinite(n) ? Math.trunc(n) : min, min), Math.max(max, min))
  const step = (delta: number) => onChange(clamp(value + delta))

  return (
    <div
      className={clx(
        "inline-flex h-10 items-center rounded-full border border-ui-border-base bg-white",
        disabled && "opacity-50",
        className
      )}
      data-testid={dataTestId}
    >
      <button
        type="button"
        aria-label={`${t("decrease")} – ${label}`}
        onClick={() => step(-1)}
        disabled={disabled || value <= min}
        className="flex size-10 items-center justify-center rounded-full text-ui-fg-base outline-none hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-300 disabled:text-ui-fg-disabled disabled:hover:bg-transparent"
      >
        <MinusMini />
      </button>
      <input
        type="number"
        inputMode="numeric"
        name={name}
        aria-label={label}
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault()
            step((e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1))
          }
        }}
        className="w-8 bg-transparent text-center xsmall:w-10 text-sm font-medium tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label={`${t("increase")} – ${label}`}
        onClick={() => step(1)}
        disabled={disabled || value >= max}
        className="flex size-10 items-center justify-center rounded-full text-ui-fg-base outline-none hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-300 disabled:text-ui-fg-disabled disabled:hover:bg-transparent"
      >
        <PlusMini />
      </button>
    </div>
  )
}
