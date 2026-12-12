import type { Field } from "payload"

/** "/categories/cani" (interno, la lingua si aggiunge da sola) oppure "https://…". */
export const validateHref = (value: unknown): true | string => {
  if (value === null || value === undefined || value === "") return true
  if (typeof value !== "string") return "Link non valido"
  if (/^\/(?!\/)[^\s]*$/.test(value)) return true
  if (/^https:\/\/[^\s]+$/.test(value)) return true
  return 'Usa un percorso interno che inizia con "/" (es. /categories/cani) oppure un indirizzo https://'
}

export const hrefField = (name = "href", label = "Link"): Field => ({
  name,
  label,
  type: "text",
  validate: validateHref,
  admin: {
    description: 'Interno: "/store", "/categories/<handle>", "/collections/<handle>", "/products/<handle>". Esterno: https://…',
  },
})

/** Bottone: testo tradotto + link. */
export const ctaField = (name = "cta", label = "Bottone"): Field => ({
  name,
  label,
  type: "group",
  fields: [
    { name: "label", label: "Testo", type: "text", localized: true },
    hrefField(),
  ],
})
