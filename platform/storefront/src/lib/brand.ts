/**
 * Identità del marchio: unica fonte per nome e colori.
 * Usata da logo, metadati, footer e testi (vedi public/brand/ per i file SVG).
 */
export const BRAND = {
  name: "Zampilo",
  /** Zampa + zampillo: le dita dell'impronta sono gocce che salgono ad arco. */
  tagline: "Trova quello che ti serve, a colpo sicuro.",
  colors: {
    ink: "#12263A",
    aqua: "#13A3A8",
    aquaLight: "#5CD3CF",
    coral: "#FF6B4A",
    paper: "#F6F8F8",
  },
} as const
