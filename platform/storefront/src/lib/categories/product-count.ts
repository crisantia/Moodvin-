/**
 * Prodotti di una categoria contando anche le sottocategorie (a ogni livello),
 * ogni prodotto una volta sola. Funzione pura, testata in __tests__/product-count.test.ts.
 * Es.: "Animali" senza prodotti diretti ma con "Ciotole (1)" → Animali (1).
 */

export type CategoryNode = {
  id: string
  parent_category_id?: string | null
  products?: ({ id: string } | null)[] | null
}

export const productCountWithDescendants = (categoryId: string, categories: CategoryNode[]): number => {
  const childrenOf = new Map<string, string[]>()
  for (const c of categories) {
    if (c.parent_category_id) childrenOf.set(c.parent_category_id, [...(childrenOf.get(c.parent_category_id) ?? []), c.id])
  }
  const byId = new Map(categories.map((c) => [c.id, c]))
  const products = new Set<string>()
  const seen = new Set<string>()
  const stack = [categoryId]
  while (stack.length) {
    const id = stack.pop()!
    if (seen.has(id)) continue // protezione da cicli nei dati
    seen.add(id)
    for (const p of byId.get(id)?.products ?? []) if (p?.id) products.add(p.id)
    stack.push(...(childrenOf.get(id) ?? []))
  }
  return products.size
}
