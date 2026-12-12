import type { CollectionBeforeValidateHook } from "payload"
import { ValidationError } from "payload"
import type { StoreId } from "../lib/constants"
import { sameStoreSet, storeConflictMessage } from "../lib/scope"

/**
 * Vieta due contenuti con la stessa chiave (es. slug "home" o handle della categoria)
 * e gli stessi negozi: lo storefront non saprebbe quale mostrare.
 */
export const uniquePerStores =
  (keyField: string, collectionLabel: string): CollectionBeforeValidateHook =>
  async ({ data, originalDoc, req, collection }) => {
    const key = (data?.[keyField] ?? originalDoc?.[keyField]) as string | undefined
    const stores = (data?.stores ?? originalDoc?.stores) as StoreId[] | undefined
    if (!key || !stores?.length) return data

    const { docs } = await req.payload.find({
      collection: collection.slug as "pages",
      where: { [keyField]: { equals: key }, ...(originalDoc?.id ? { id: { not_equals: originalDoc.id } } : {}) },
      draft: true,
      limit: 50,
      depth: 0,
      req,
      overrideAccess: true,
    })
    const clash = docs.find((d) => sameStoreSet(((d as { stores?: string[] }).stores ?? []) as string[], stores))
    if (clash) {
      throw new ValidationError({
        collection: collection.slug,
        errors: [{ path: "stores", message: storeConflictMessage(`${collectionLabel} ${key}`, stores) }],
      })
    }
    return data
  }
