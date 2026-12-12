import type { Field } from "payload"
import { STORE_LABELS, STORES } from "../lib/constants"

/** Negozi in cui il contenuto è visibile (multistore, vedi lib/stores dello storefront). */
export const storesField: Field = {
  name: "stores",
  label: "Negozi",
  type: "select",
  hasMany: true,
  required: true,
  defaultValue: [...STORES],
  options: STORES.map((value) => ({ value, label: STORE_LABELS[value] })),
  index: true,
  admin: {
    position: "sidebar",
    description: "Un contenuto per un solo negozio prevale su quello per tutti i negozi.",
  },
}
