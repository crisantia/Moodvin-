import type { CollectionConfig } from "payload"
import { APIError } from "payload"
import { mediaStorageReady } from "../lib/storage"
import { anyone, authenticated } from "../access"
import { requiredInDefaultLocale } from "../fields/localized"
import { revalidateAfterChange, revalidateAfterDelete } from "../hooks/revalidate-storefront"

/** Immagini: S3 (SeaweedFS in locale, S3/R2 in produzione) se S3_BUCKET è impostato. */
export const Media: CollectionConfig = {
  slug: "media",
  labels: { singular: "Immagine", plural: "Immagini" },
  admin: { group: "Contenuti", useAsTitle: "alt" },
  access: { read: anyone, create: authenticated, update: authenticated, delete: authenticated },
  hooks: {
    // In produzione le immagini vanno solo su S3: il disco del container si perde a ogni aggiornamento.
    beforeOperation: [
      ({ operation, args }) => {
        if ((operation === "create" || operation === "update") && !mediaStorageReady(process.env)) {
          throw new APIError("Immagini: configura S3_BUCKET (e le altre variabili S3_*) per caricare file in produzione.", 503)
        }
        return args
      },
    ],
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  upload: {
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    focalPoint: true,
    formatOptions: { format: "webp", options: { quality: 82 } },
    imageSizes: [
      { name: "mobile", width: 800, formatOptions: { format: "webp", options: { quality: 80 } } },
      { name: "tablet", width: 1280, formatOptions: { format: "webp", options: { quality: 80 } } },
      { name: "desktop", width: 1920, formatOptions: { format: "webp", options: { quality: 82 } } },
    ],
    adminThumbnail: "mobile",
  },
  fields: [
    {
      name: "alt",
      label: "Testo alternativo",
      type: "text",
      localized: true,
      validate: requiredInDefaultLocale,
      admin: { description: "Descrive l'immagine per chi non la vede (accessibilità e SEO)." },
    },
  ],
}
