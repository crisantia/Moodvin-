import tokens from "./design-tokens.json"

/**
 * Identità del marchio: unica fonte per nome e colori.
 * Usata da logo, metadati, footer e testi (vedi public/brand/ per i file SVG).
 * I colori vengono da design-tokens.json, lo stesso file che alimenta il tema
 * Tailwind (classi bg-brand-ink, text-brand-sale, tracking-caps…).
 */
export const BRAND = {
  name: "Zampilo",
  /** Zampa + zampillo: le dita dell'impronta sono gocce che salgono ad arco. */
  tagline: "Trova quello che ti serve, a colpo sicuro.",
  colors: {
    ink: tokens.colors.ink,
    aqua: tokens.colors.aqua,
    aquaLight: tokens.colors["aqua-light"],
    coral: tokens.colors.coral,
    /** Corallo scuro per testo su bianco (prezzi in saldo): contrasto AA. */
    sale: tokens.colors.sale,
    paper: tokens.colors.paper,
  },
} as const
