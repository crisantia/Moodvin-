import type { SearchTypes } from '@medusajs/framework/types'
import {
  defineSearchIndex,
  graphConsume,
  graphSeed,
  search,
} from '@medusajs/framework/utils'
import {
  CategoryRow,
  CategorySearchDocument,
  toCategoryDocument,
} from '../utils/search/category-document'

/**
 * Indice delle categorie per i suggerimenti del pannello di ricerca:
 * scrivendo "camera" il cliente vede la categoria e ci arriva con un clic.
 * Vedi docs/adr/0002-motore-di-ricerca.md.
 */
const CATEGORY_GRAPH_FIELDS = [
  'id',
  'name',
  'handle',
  'description',
  'is_active',
  'is_internal',
  'parent_category.name',
  'products.id',
  'products.status',
]

const categoryFields = search.define({
  id: search.keyword().filterable().retrievable(),
  name: search.text().searchable({ weight: 3 }).sortable().retrievable(),
  description: search.text().searchable({ weight: 1 }).retrievable(false),
  handle: search.keyword().retrievable(),
  parent_name: search.text().searchable({ weight: 1 }).retrievable(),
  product_count: search.integer().sortable().retrievable(),
})

type CategoryDocument = SearchTypes.InferSearchDocumentType<typeof categoryFields>

/** Solo categorie attive e pubbliche: le altre escono dall'indice. */
const source = {
  fields: CATEGORY_GRAPH_FIELDS,
  transform: (rows: CategoryRow[]): CategoryDocument[] =>
    rows
      .map(toCategoryDocument)
      .filter((doc): doc is CategorySearchDocument => doc !== null),
}

const CATEGORY_EVENTS = [
  'product-category.created',
  'product-category.updated',
  'product-category.deleted',
  // Il conteggio prodotti cambia quando un prodotto viene creato, pubblicato o eliminato.
  'product.created',
  'product.updated',
  'product.deleted',
]

/** Gli eventi dei prodotti portano l'id del prodotto: si risale alle sue categorie. */
async function resolveCategoryIds(
  eventName: string,
  eventData: unknown,
  { container: { query } }: SearchTypes.SearchIngestionContext
): Promise<string[]> {
  const ids = (Array.isArray(eventData) ? eventData : [eventData])
    .map((entry) => (entry as { id?: string } | undefined)?.id)
    .filter((id): id is string => Boolean(id))

  if (!eventName.startsWith('product.')) {
    return ids
  }

  // withDeleted: un prodotto eliminato porta ancora alle sue categorie, da ricontare.
  const { data } = await query.graph({
    entity: 'product',
    fields: ['categories.id'],
    filters: { id: ids },
    withDeleted: true,
  })
  return [
    ...new Set(
      (data as { categories?: ({ id?: string } | null)[] | null }[])
        .flatMap((product) => product.categories ?? [])
        .map((category) => category?.id)
        .filter((id): id is string => Boolean(id))
    ),
  ]
}

export default defineSearchIndex({
  name: 'category',
  entity: 'product_category',
  primary_key: 'id',
  fields: categoryFields,
  settings: {
    typo_tolerance: { enabled: true },
    provider_options: {
      // Sinonimi di base del catalogo demo; con il multilingua diventano per lingua.
      meilisearch: {
        synonyms: {
          camera: ['webcam', 'fotocamera'],
          webcam: ['camera'],
          cuffie: ['headset', 'headphones'],
          headset: ['cuffie'],
          schermo: ['monitor'],
          monitor: ['schermo'],
          telefono: ['phone', 'smartphone'],
          portatile: ['laptop'],
          laptop: ['portatile'],
        },
      },
    },
  },
  events: CATEGORY_EVENTS,
  consume: graphConsume<typeof categoryFields, CategoryRow>({
    ...source,
    resolve_ids: (event, context) =>
      resolveCategoryIds(event.name, event.data, context),
    is_delete: (event) => event.name === 'product-category.deleted',
  }),
  seed: graphSeed<typeof categoryFields, CategoryRow>(source),
})
