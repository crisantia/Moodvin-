import type { Field } from "payload"
import { validateWindow } from "../lib/scope"

/**
 * Finestra di visibilità di un blocco (campagne: Black Friday, saldi…).
 * Lo storefront la valuta a ogni visita: il blocco si accende e si spegne da solo.
 */
export const visibilityFields: Field = {
  type: "collapsible",
  label: "Visibilità (facoltativa)",
  admin: { initCollapsed: true },
  fields: [
    {
      type: "row",
      fields: [
        {
          name: "visibleFrom",
          label: "Visibile dal",
          type: "date",
          admin: { date: { pickerAppearance: "dayAndTime" }, width: "50%" },
        },
        {
          name: "visibleUntil",
          label: "Visibile fino al",
          type: "date",
          admin: { date: { pickerAppearance: "dayAndTime" }, width: "50%" },
          validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
            validateWindow(siblingData?.visibleFrom as string | null, value as string | null),
        },
      ],
    },
  ],
}
