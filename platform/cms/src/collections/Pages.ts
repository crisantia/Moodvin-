import type { CollectionConfig } from "payload"
import { PAGE_BLOCKS } from "../blocks"
import { authenticated, publishedOrAuthenticated } from "../access"
import { storesField } from "../fields/stores"
import { revalidateAfterChange, revalidateAfterDelete } from "../hooks/revalidate-storefront"
import { uniquePerStores } from "../hooks/unique-scope"
import { HOME_SLUG } from "../lib/constants"

export const Pages: CollectionConfig = {
  slug: "pages",
  labels: { singular: "Pagina", plural: "Pagine" },
  admin: {
    group: "Contenuti",
    useAsTitle: "title",
    defaultColumns: ["title", "slug", "stores", "_status", "updatedAt"],
    description: `La home è la pagina con slug "${HOME_SLUG}".`,
  },
  access: {
    read: publishedOrAuthenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  versions: { drafts: { autosave: { interval: 2000 } }, maxPerDoc: 30 },
  hooks: {
    beforeValidate: [uniquePerStores("slug", "pagina")],
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  fields: [
    {
      name: "title",
      label: "Nome interno",
      type: "text",
      required: true,
      admin: { description: "Solo per il pannello (es. \"Home Black Friday\"). Il titolo per Google è nella scheda SEO." },
    },
    {
      name: "slug",
      label: "Slug",
      type: "text",
      required: true,
      index: true,
      defaultValue: HOME_SLUG,
      validate: (value: unknown) =>
        typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
          ? true
          : 'Solo minuscole, numeri e trattini (es. "home", "chi-siamo")',
      admin: { position: "sidebar" },
    },
    storesField,
    {
      type: "tabs",
      tabs: [
        {
          label: "Contenuto",
          fields: [{ name: "layout", label: "Blocchi", type: "blocks", blocks: PAGE_BLOCKS }],
        },
        {
          label: "SEO",
          fields: [
            {
              name: "seo",
              type: "group",
              fields: [
                { name: "title", label: "Titolo (Google)", type: "text", localized: true, maxLength: 70 },
                { name: "description", label: "Descrizione (Google)", type: "textarea", localized: true, maxLength: 170 },
              ],
            },
          ],
        },
      ],
    },
  ],
}
