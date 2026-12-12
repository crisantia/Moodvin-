import type { CollectionConfig } from "payload"
import { CATEGORY_TOP_BLOCKS, PAGE_BLOCKS } from "../blocks"
import { authenticated, publishedOrAuthenticated } from "../access"
import { storesField } from "../fields/stores"
import { revalidateAfterChange, revalidateAfterDelete } from "../hooks/revalidate-storefront"
import { uniquePerStores } from "../hooks/unique-scope"
import { validateMedusaHandle } from "../lib/medusa"

/** Contenuti di una categoria Medusa: banner sopra i prodotti, blocchi sotto, testo SEO. */
export const CategoryContent: CollectionConfig = {
  slug: "category-content",
  labels: { singular: "Contenuto categoria", plural: "Contenuti categorie" },
  admin: {
    group: "Contenuti",
    useAsTitle: "categoryHandle",
    defaultColumns: ["categoryHandle", "stores", "_status", "updatedAt"],
    description: "Personalizza una categoria del negozio (banner, testi). Prodotti e prezzi restano in Medusa.",
  },
  access: {
    read: publishedOrAuthenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  versions: { drafts: { autosave: { interval: 2000 } }, maxPerDoc: 30 },
  hooks: {
    beforeValidate: [uniquePerStores("categoryHandle", "categoria")],
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  fields: [
    {
      name: "categoryHandle",
      label: "Handle della categoria",
      type: "text",
      required: true,
      index: true,
      validate: (value: unknown) => validateMedusaHandle("category", { required: true })(value),
      admin: { description: "Come nell'URL del negozio: /categories/<handle>" },
    },
    storesField,
    {
      type: "tabs",
      tabs: [
        {
          label: "Sopra i prodotti",
          fields: [{ name: "top", label: "Blocchi", type: "blocks", blocks: CATEGORY_TOP_BLOCKS, maxRows: 3 }],
        },
        {
          label: "Sotto i prodotti",
          fields: [{ name: "bottom", label: "Blocchi", type: "blocks", blocks: PAGE_BLOCKS }],
        },
      ],
    },
  ],
}
