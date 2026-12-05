/**
 * Trasforma una categoria letta da query.graph nel documento dell'indice di
 * ricerca. Funzione pura: testabile senza Medusa né motore di ricerca.
 */

export type CategoryRow = {
  id: string
  name?: string | null
  handle?: string | null
  description?: string | null
  is_active?: boolean | null
  is_internal?: boolean | null
  parent_category?: { name?: string | null } | null
  products?: ({ id?: string | null; status?: string | null } | null)[] | null
}

export type CategorySearchDocument = {
  id: string
  name: string
  description: string | null
  handle: string
  parent_name: string | null
  product_count: number
}

/** `null` = la categoria non va nell'indice (non attiva, interna o senza handle). */
export const toCategoryDocument = (row: CategoryRow): CategorySearchDocument | null => {
  const name = row.name?.trim()
  const handle = row.handle?.trim()

  if (!row.is_active || row.is_internal || !name || !handle) {
    return null
  }

  const productCount = (row.products ?? []).filter(
    (product) => product?.id && product.status === 'published'
  ).length

  return {
    id: row.id,
    name,
    description: row.description?.trim() || null,
    handle,
    parent_name: row.parent_category?.name?.trim() || null,
    product_count: productCount,
  }
}
