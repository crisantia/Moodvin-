/**
 * Stili condivisi dello stile minimale (classi Tailwind sui token di
 * src/lib/design-tokens.json). Funzioni pure, testate in __tests__: le pagine
 * compongono questi pezzi invece di ripetere valori sparsi.
 */

/**
 * Unisce classi senza "fonderle". Da usare al posto di clx (tailwind-merge) con
 * i token del tema: tailwind-merge non conosce text-caption/text-nav/text-display
 * e li scarterebbe come colori in conflitto con text-brand-*.
 */
export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(" ")

/** Anello di fuoco comune (acqua del marchio). */
export const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-brand-aqua"

export type ButtonVariant = "ink" | "inverse" | "outline"

/**
 * Pulsante principale: angoli vivi, alto 48px, testo 12px maiuscolo spaziato.
 * - ink: fondo inchiostro, testo bianco (su fondo chiaro)
 * - inverse: fondo bianco, testo inchiostro (su foto scure)
 * - outline: bordo sottile, fondo trasparente
 */
export const buttonStyles = ({
  variant = "ink",
  fullWidth = false,
}: { variant?: ButtonVariant; fullWidth?: boolean } = {}): string =>
  cx(
    "inline-flex h-12 items-center justify-center gap-2 px-7 text-xs font-medium uppercase tracking-caps transition-colors disabled:opacity-60",
    focusRing,
    "focus-visible:ring-offset-2",
    fullWidth ? "w-full" : "w-fit",
    variant === "ink" && "bg-brand-ink text-white hover:bg-brand-ink-hover",
    variant === "inverse" && "bg-white text-brand-ink hover:bg-brand-paper",
    variant === "outline" && "border border-brand-line-strong bg-transparent text-brand-ink hover:border-brand-ink"
  )

/** Pulsante a icona dell'header: area di tocco 44×44, icona a tratto sottile. */
export const iconButtonStyles = cx(
  "inline-flex h-11 w-11 items-center justify-center text-brand-ink transition-colors hover:text-brand-aqua",
  focusRing
)

/** Link testuale dell'header (preventivo, "IT ⌄"): alto 44px. */
export const navTextStyles = cx(
  "inline-flex h-11 items-center px-2.5 text-nav text-brand-ink transition-colors hover:text-brand-aqua",
  focusRing
)

/** Titolo di sezione: piccolo, maiuscolo, spaziato ("I PIÙ AMATI"). */
export const sectionTitleStyles = "text-nav font-medium uppercase tracking-caps text-brand-ink"

/** Etichetta piccola maiuscola ("PAESE E LINGUA", occhielli). */
export const capsLabelStyles = "text-caption font-medium uppercase tracking-caps"

/**
 * Griglia prodotti (categoria, catalogo, ricerca): 2 colonne sul telefono,
 * 3 da 1024px, 4 da 1280px. `bleed`: sul telefono immagini a tutta larghezza
 * con gutter di 2px (il testo delle schede rientra con ProductCard `bleed`).
 */
export const productGridStyles = ({ bleed = false }: { bleed?: boolean } = {}): string =>
  cx(
    "grid w-full grid-cols-2 gap-y-8 small:grid-cols-3 small:gap-x-4 small:gap-y-12 medium:grid-cols-4",
    bleed ? "-mx-6 w-auto gap-x-0.5 xsmall:mx-0 xsmall:w-full xsmall:gap-x-3" : "gap-x-3"
  )

/** Fila di prodotti (home, correlati): 2 colonne sul telefono, 4 da 1024px. */
export const productRowStyles = "grid grid-cols-2 gap-x-3 gap-y-8 small:grid-cols-4 small:gap-x-4"
