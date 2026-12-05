/**
 * Scelta della variante di un prodotto (colore, memoria, taglia…).
 * Funzioni pure, senza React né Next: le usano il selettore B2C e la lista B2B,
 * e si testano in __tests__/variant-selection.test.ts.
 *
 * Le opzioni si confrontano per id (option_id), mai per posizione: Medusa non
 * garantisce che le opzioni di una variante siano nello stesso ordine di quelle
 * del prodotto.
 */

export type OptionLike = {
  id: string
  title?: string | null
  values?: { value?: string | null }[] | null
}

export type VariantLike = {
  id: string
  title?: string | null
  sku?: string | null
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_quantity?: number | null
  options?: { option_id?: string | null; value?: string | null }[] | null
}

/** Scelta corrente: id opzione → valore. */
export type Selection = Record<string, string>

export type SelectableOption = { id: string; title: string; values: string[] }

/** Opzione segnaposto che Medusa crea per i prodotti senza varianti reali. */
const DEFAULT_OPTION_TITLE = "Default option"

/**
 * Opzioni da mostrare al cliente, nell'ordine del prodotto, senza duplicati né
 * segnaposto. Se si passano le varianti, restano solo i valori che almeno una
 * variante usa davvero (un valore senza varianti non si può comprare).
 */
export const selectableOptions = (
  options: OptionLike[] | null | undefined,
  variants?: VariantLike[] | null
): SelectableOption[] =>
  (options ?? [])
    .filter((option) => option.title !== DEFAULT_OPTION_TITLE)
    .map((option) => {
      const used = variants ? new Set(variants.map((v) => variantValue(v, option.id))) : undefined
      return {
        id: option.id,
        title: option.title ?? "",
        values: [...new Set((option.values ?? []).map((v) => v.value ?? "").filter(Boolean))].filter(
          (value) => !used || used.has(value)
        ),
      }
    })
    .filter((option) => option.values.length > 0)

/** Valori di una variante indicizzati per id opzione. */
export const variantSelection = (variant: VariantLike): Selection =>
  Object.fromEntries(
    (variant.options ?? [])
      .filter((o) => o.option_id && o.value)
      .map((o) => [o.option_id as string, o.value as string])
  )

/** Valore della variante per una certa opzione (per allineare righe e colonne). */
export const variantValue = (variant: VariantLike, optionId: string): string | undefined =>
  variantSelection(variant)[optionId]

const matches = (variant: VariantLike, selection: Selection) => {
  const values = variantSelection(variant)
  return Object.entries(selection).every(([optionId, value]) => values[optionId] === value)
}

/** La variante che corrisponde a una scelta completa (tutte le opzioni scelte). */
export const findVariant = <V extends VariantLike>(
  variants: V[] | null | undefined,
  options: SelectableOption[],
  selection: Selection
): V | undefined => {
  if (options.some((option) => !selection[option.id])) {
    return undefined
  }
  return (variants ?? []).find((variant) => matches(variant, selection))
}

/** Opzioni ancora da scegliere, nell'ordine del prodotto. */
export const missingOptions = (options: SelectableOption[], selection: Selection): SelectableOption[] =>
  options.filter((option) => !selection[option.id])

export type StockStatus = { kind: "in_stock" } | { kind: "low"; count: number } | { kind: "out" }

/** Sotto questa soglia si mostra "Ultimi N pezzi". */
export const LOW_STOCK_THRESHOLD = 5

export const stockStatus = (variant: VariantLike | undefined): StockStatus => {
  if (!variant) return { kind: "out" }
  if (!variant.manage_inventory || variant.allow_backorder) return { kind: "in_stock" }
  const count = Math.max(variant.inventory_quantity ?? 0, 0)
  if (count === 0) return { kind: "out" }
  return count <= LOW_STOCK_THRESHOLD ? { kind: "low", count } : { kind: "in_stock" }
}

/** Quantità massima acquistabile: le giacenze se gestite, altrimenti il limite generale. */
export const maxQuantity = (variant: VariantLike | undefined, hardLimit: number): number => {
  if (!variant) return 0
  if (!variant.manage_inventory || variant.allow_backorder) return hardLimit
  return Math.min(Math.max(variant.inventory_quantity ?? 0, 0), hardLimit)
}

export type ValueState = "available" | "out_of_stock" | "unavailable"

/**
 * Stato di un valore, date le altre scelte già fatte:
 * - "unavailable": nessuna variante ha questa combinazione (il valore si disattiva);
 * - "out_of_stock": la combinazione esiste ma è esaurita (si mostra barrato, resta cliccabile);
 * - "available": almeno una variante acquistabile.
 */
export const valueState = (
  variants: VariantLike[] | null | undefined,
  selection: Selection,
  optionId: string,
  value: string
): ValueState => {
  const others = Object.fromEntries(Object.entries(selection).filter(([id]) => id !== optionId))
  const candidates = (variants ?? []).filter((variant) => matches(variant, { ...others, [optionId]: value }))
  if (!candidates.length) return "unavailable"
  return candidates.some((variant) => stockStatus(variant).kind !== "out") ? "available" : "out_of_stock"
}

/**
 * Scelta iniziale: la variante nell'URL (?variant=), altrimenti solo le opzioni
 * con un unico valore. Non si preseleziona altro: il cliente sceglie davvero.
 */
export const initialSelection = (
  variants: VariantLike[] | null | undefined,
  options: SelectableOption[],
  variantId?: string | null
): Selection => {
  const fromUrl = variantId ? (variants ?? []).find((variant) => variant.id === variantId) : undefined
  if (fromUrl) {
    const values = variantSelection(fromUrl)
    return Object.fromEntries(options.filter((o) => values[o.id]).map((o) => [o.id, values[o.id]]))
  }
  return Object.fromEntries(options.filter((o) => o.values.length === 1).map((o) => [o.id, o.values[0]]))
}

/**
 * Cambia un valore. Se con la nuova scelta la combinazione non esiste più,
 * tiene il nuovo valore e scarta le altre scelte incompatibili, invece di
 * lasciare il cliente su una combinazione impossibile.
 */
export const selectValue = (
  variants: VariantLike[] | null | undefined,
  selection: Selection,
  optionId: string,
  value: string
): Selection => {
  const next = { ...selection, [optionId]: value }
  if ((variants ?? []).some((variant) => matches(variant, next))) {
    return next
  }
  const compatible = (variants ?? []).filter((variant) => matches(variant, { [optionId]: value }))
  return Object.fromEntries(
    Object.entries(next).filter(
      ([id, v]) => id === optionId || compatible.some((variant) => variantSelection(variant)[id] === v)
    )
  )
}

/** Opzione colore, riconosciuta dal titolo nelle 5 lingue del negozio. */
export const isColorOption = (title: string): boolean =>
  /^(colou?re?s?|farbe|couleur|color)$/i.test(title.trim())

const SWATCHES: Record<string, string> = {
  black: "#111111", nero: "#111111", schwarz: "#111111", noir: "#111111", negro: "#111111",
  white: "#FFFFFF", bianco: "#FFFFFF", weiss: "#FFFFFF", "weiß": "#FFFFFF", blanc: "#FFFFFF", blanco: "#FFFFFF",
  red: "#D7263D", rosso: "#D7263D", rot: "#D7263D", rouge: "#D7263D", rojo: "#D7263D",
  blue: "#2563EB", blu: "#2563EB", blau: "#2563EB", bleu: "#2563EB", azul: "#2563EB",
  purple: "#7C3AED", viola: "#7C3AED", lila: "#7C3AED", violet: "#7C3AED", morado: "#7C3AED",
  green: "#16A34A", verde: "#16A34A", "grün": "#16A34A", vert: "#16A34A",
  grey: "#9CA3AF", gray: "#9CA3AF", grigio: "#9CA3AF", grau: "#9CA3AF", gris: "#9CA3AF",
  silver: "#C0C4CC", argento: "#C0C4CC", silber: "#C0C4CC", argent: "#C0C4CC", plata: "#C0C4CC",
  gold: "#D4AF37", oro: "#D4AF37", or: "#D4AF37",
  pink: "#EC4899", rosa: "#EC4899", rose: "#EC4899",
  yellow: "#FACC15", giallo: "#FACC15", gelb: "#FACC15", jaune: "#FACC15", amarillo: "#FACC15",
  orange: "#F97316", arancione: "#F97316", naranja: "#F97316",
  brown: "#8B5E3C", marrone: "#8B5E3C", braun: "#8B5E3C", marron: "#8B5E3C",
  beige: "#E8D9C0",
}

/** Colore del pallino per un valore (es. "Purple"); undefined se non riconosciuto. */
export const swatchColor = (value: string): string | undefined => SWATCHES[value.trim().toLowerCase()]
