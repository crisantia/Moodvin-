import type { Block, Field } from "payload"
import { lexicalHTMLField } from "@payloadcms/richtext-lexical"
import { ctaField, hrefField } from "../fields/link"
import { requiredInDefaultLocale, requiredRichTextInDefaultLocale } from "../fields/localized"
import { visibilityFields } from "../fields/visibility"
import { validateMedusaHandle } from "../lib/medusa"

/**
 * Blocchi della home e delle pagine (stile Page Builder). Ogni blocco ha un
 * componente nello storefront: platform/storefront/src/modules/cms/blocks/<slug>.
 * Aggiungere un blocco = qui + schema zod + componente nello storefront.
 */

const image = (name: string, label: string, required = false, description?: string): Field => ({
  name,
  label,
  type: "upload",
  relationTo: "media",
  required,
  admin: description ? { description } : undefined,
})

const withVisibility = (block: Block): Block => ({ ...block, fields: [...block.fields, visibilityFields] })

export const HeroBlock = withVisibility({
  slug: "hero",
  labels: { singular: "Hero (immagine grande)", plural: "Hero" },
  interfaceName: "HeroBlock",
  fields: [
    image("image", "Immagine (computer)", true, "Consigliata 1920×800."),
    image("mobileImage", "Immagine (telefono)", false, "Consigliata 800×1000. Se vuota si usa quella per computer."),
    { name: "eyebrow", label: "Sopratitolo", type: "text", localized: true },
    { name: "title", label: "Titolo", type: "text", localized: true, validate: requiredInDefaultLocale },
    { name: "subtitle", label: "Sottotitolo", type: "textarea", localized: true },
    ctaField(),
    {
      type: "row",
      fields: [
        {
          name: "align",
          label: "Allineamento testo",
          type: "select",
          defaultValue: "center",
          options: [
            { value: "left", label: "Sinistra" },
            { value: "center", label: "Centro" },
          ],
          admin: { width: "50%" },
        },
        {
          name: "theme",
          label: "Colore testo",
          type: "select",
          defaultValue: "dark",
          options: [
            { value: "dark", label: "Scuro (su immagine chiara)" },
            { value: "light", label: "Chiaro (su immagine scura)" },
          ],
          admin: { width: "50%" },
        },
      ],
    },
  ],
})

export const BannerRowBlock = withVisibility({
  slug: "bannerRow",
  labels: { singular: "Fila di banner", plural: "File di banner" },
  interfaceName: "BannerRowBlock",
  fields: [
    {
      name: "banners",
      label: "Banner",
      type: "array",
      minRows: 1,
      maxRows: 3,
      required: true,
      fields: [
        image("image", "Immagine", true),
        image("mobileImage", "Immagine (telefono)"),
        { name: "title", label: "Titolo", type: "text", localized: true },
        { name: "subtitle", label: "Sottotitolo", type: "text", localized: true },
        hrefField(),
      ],
    },
  ],
})

export const ProductCarouselBlock = withVisibility({
  slug: "productCarousel",
  labels: { singular: "Carosello prodotti", plural: "Caroselli prodotti" },
  interfaceName: "ProductCarouselBlock",
  fields: [
    { name: "title", label: "Titolo", type: "text", localized: true },
    {
      name: "source",
      label: "Prodotti da",
      type: "radio",
      required: true,
      defaultValue: "category",
      options: [
        { value: "category", label: "Una categoria" },
        { value: "collection", label: "Una collezione" },
        { value: "products", label: "Prodotti scelti" },
      ],
    },
    {
      name: "categoryHandle",
      label: "Handle della categoria",
      type: "text",
      admin: { condition: (_, s) => s?.source === "category", description: "Come nell'URL: /categories/<handle>" },
      validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
        siblingData?.source === "category" ? validateMedusaHandle("category", { required: true })(value) : true,
    },
    {
      name: "collectionHandle",
      label: "Handle della collezione",
      type: "text",
      admin: { condition: (_, s) => s?.source === "collection" },
      validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
        siblingData?.source === "collection" ? validateMedusaHandle("collection", { required: true })(value) : true,
    },
    {
      name: "productHandles",
      label: "Prodotti",
      type: "array",
      maxRows: 24,
      admin: { condition: (_, s) => s?.source === "products" },
      fields: [
        {
          name: "handle",
          label: "Handle del prodotto",
          type: "text",
          required: true,
          validate: (value: unknown) => validateMedusaHandle("product", { required: true })(value),
        },
      ],
    },
    {
      name: "limit",
      label: "Quanti prodotti",
      type: "number",
      defaultValue: 8,
      min: 2,
      max: 24,
      admin: { condition: (_, s) => s?.source !== "products" },
    },
    { name: "showViewAll", label: 'Mostra "Vedi tutti"', type: "checkbox", defaultValue: true },
  ],
})

export const CategoryGridBlock = withVisibility({
  slug: "categoryGrid",
  labels: { singular: "Griglia categorie", plural: "Griglie categorie" },
  interfaceName: "CategoryGridBlock",
  fields: [
    { name: "title", label: "Titolo", type: "text", localized: true },
    {
      name: "categories",
      label: "Categorie",
      type: "array",
      minRows: 1,
      maxRows: 12,
      required: true,
      fields: [
        {
          name: "handle",
          label: "Handle della categoria",
          type: "text",
          required: true,
          validate: (value: unknown) => validateMedusaHandle("category", { required: true })(value),
        },
        { name: "label", label: "Nome (vuoto = quello di Medusa)", type: "text", localized: true },
        image("image", "Immagine"),
      ],
    },
  ],
})

export const ImageTextBlock = withVisibility({
  slug: "imageText",
  labels: { singular: "Immagine e testo", plural: "Immagine e testo" },
  interfaceName: "ImageTextBlock",
  fields: [
    image("image", "Immagine", true),
    { name: "title", label: "Titolo", type: "text", localized: true },
    { name: "body", label: "Testo", type: "richText", localized: true },
    lexicalHTMLField({ htmlFieldName: "bodyHtml", lexicalFieldName: "body" }),
    ctaField(),
    {
      name: "imagePosition",
      label: "Immagine a",
      type: "select",
      defaultValue: "left",
      options: [
        { value: "left", label: "Sinistra" },
        { value: "right", label: "Destra" },
      ],
    },
  ],
})

export const RichTextBlock = withVisibility({
  slug: "richText",
  labels: { singular: "Testo", plural: "Testi" },
  interfaceName: "RichTextBlock",
  fields: [
    { name: "content", label: "Testo", type: "richText", localized: true, validate: requiredRichTextInDefaultLocale },
    lexicalHTMLField({ htmlFieldName: "contentHtml", lexicalFieldName: "content" }),
  ],
})

export const USP_ICONS = ["truck", "return", "lock", "chat", "star", "leaf"] as const

export const UspBarBlock = withVisibility({
  slug: "uspBar",
  labels: { singular: "Barra vantaggi", plural: "Barre vantaggi" },
  interfaceName: "UspBarBlock",
  fields: [
    {
      name: "items",
      label: "Vantaggi",
      type: "array",
      minRows: 1,
      maxRows: 4,
      required: true,
      fields: [
        {
          name: "icon",
          label: "Icona",
          type: "select",
          required: true,
          defaultValue: "truck",
          options: [
            { value: "truck", label: "Spedizione" },
            { value: "return", label: "Reso" },
            { value: "lock", label: "Pagamento sicuro" },
            { value: "chat", label: "Assistenza" },
            { value: "star", label: "Qualità" },
            { value: "leaf", label: "Natura" },
          ],
        },
        { name: "text", label: "Testo", type: "text", localized: true, validate: requiredInDefaultLocale },
      ],
    },
  ],
})

/** Blocchi per pagine e home. */
export const PAGE_BLOCKS: Block[] = [
  HeroBlock,
  BannerRowBlock,
  ProductCarouselBlock,
  CategoryGridBlock,
  ImageTextBlock,
  RichTextBlock,
  UspBarBlock,
]

/** Blocchi in testa a una categoria (sopra i prodotti). */
export const CATEGORY_TOP_BLOCKS: Block[] = [HeroBlock, BannerRowBlock, UspBarBlock, RichTextBlock]
