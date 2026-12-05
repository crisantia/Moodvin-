/**
 * Suggerimenti di categoria per il pannello di ricerca.
 *
 * Due fonti, unite senza doppioni:
 * 1. categorie il cui nome corrisponde alla ricerca (indice `category`) → pagina della categoria;
 * 2. categorie dei prodotti trovati ("camera" → webcam → Accessories) → pagina prodotti
 *    filtrata per quella categoria.
 * Funzione pura: nessuna dipendenza da React o InstantSearch, testata in __tests__.
 */

export type CategoryHitDocument = {
  id: string
  name: string
  handle: string
  product_count?: number | null
}

export type CategorySuggestion = {
  key: string
  name: string
  /** Percorso senza prefisso del paese: lo aggiunge LocalizedClientLink. */
  href: string
  count: number | null
  source: "category" | "products"
}

/** Filtro per categoria nella pagina prodotti (routing InstantSearch dell'indice `product`). */
export const storeCategoryFilterHref = (categoryName: string) =>
  `/store?${new URLSearchParams({ "product[refinementList][category][0]": categoryName })}`

const normalize = (name: string) => name.trim().toLowerCase()

export const buildCategorySuggestions = (
  categoryHits: CategoryHitDocument[],
  productCategories: unknown[],
  max: number
): CategorySuggestion[] => {
  const suggestions: CategorySuggestion[] = []
  const seen = new Set<string>()

  for (const hit of categoryHits) {
    const name = hit.name?.trim()
    const handle = hit.handle?.trim()
    if (!name || !handle || seen.has(normalize(name))) {
      continue
    }
    seen.add(normalize(name))
    suggestions.push({
      key: `category-${hit.id}`,
      name,
      href: `/categories/${handle}`,
      count: typeof hit.product_count === "number" ? hit.product_count : null,
      source: "category",
    })
  }

  // Categorie dei prodotti trovati, ordinate per quanti prodotti trovati contengono.
  const counts = new Map<string, { name: string; count: number }>()
  for (const value of productCategories) {
    for (const raw of Array.isArray(value) ? value : []) {
      const name = typeof raw === "string" ? raw.trim() : ""
      if (!name) {
        continue
      }
      const entry = counts.get(normalize(name)) ?? { name, count: 0 }
      entry.count += 1
      counts.set(normalize(name), entry)
    }
  }

  const fromProducts = [...counts.entries()].sort((a, b) => b[1].count - a[1].count)
  for (const [key, { name, count }] of fromProducts) {
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    suggestions.push({
      key: `products-${key}`,
      name,
      href: storeCategoryFilterHref(name),
      count,
      source: "products",
    })
  }

  return suggestions.slice(0, max)
}
