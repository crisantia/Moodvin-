import type { CjProductData, CjVariantData } from "../../modules/cj-dropshipping/lib/types"
import { retailPriceEur, type PricingRule } from "./pricing"

/**
 * Da prodotto CJ a prodotto Medusa (pattern Mapper, funzione pura).
 * Le opzioni (Colore, Taglia…) vengono da productKeyEn ("Color-Size") e da
 * variantKey di ogni variante ("Black-XL"); se non tornano si usa un'unica
 * opzione "Variante" con il nome della variante, così l'importazione non fallisce.
 */

export type MappedCjVariant = {
  cj_vid: string
  cj_sku: string | null
  cost_usd: number
  weight_g: number | null
  stock: number
  sku: string
  /** Spedizione CJ stimata per 1 pezzo (USD) e corriere, se disponibile. */
  shipping_usd: number | null
  shipping_logistic: string | null
}

export type MappedCjProduct = {
  product: {
    title: string
    handle: string
    subtitle?: string
    description: string
    status: "draft" | "published"
    thumbnail?: string
    images: { url: string }[]
    weight?: number
    shipping_profile_id: string
    sales_channels: { id: string }[]
    category_ids: string[]
    collection_id?: string
    options: { title: string; values: string[] }[]
    variants: {
      title: string
      sku: string
      options: Record<string, string>
      prices: { amount: number; currency_code: string }[]
      manage_inventory: true
      allow_backorder: false
      weight?: number
      metadata: { cj_vid: string }
    }[]
    metadata: { source: "cjdropshipping"; cj_pid: string }
  }
  variants: MappedCjVariant[]
}

export type MapOptions = {
  pricing: PricingRule
  shippingProfileId: string
  salesChannelIds: string[]
  status: "draft" | "published"
  /** Paese del magazzino CJ di partenza: la giacenza si legge lì. */
  fromCountryCode: string
  /** Categorie del negozio in cui mettere il prodotto. */
  categoryIds?: string[]
  /** Collezione (es. "Featured" per la home). */
  collectionId?: string | null
  /** Spedizione stimata per vid (utils/cj/shipping-estimate.ts). */
  shippingByVid?: Record<string, { usd: number; logistic: string }>
  /** Prezzo lordo per variante (regole complete); se assente si usa `pricing`. */
  priceFor?: (variant: MappedCjVariant) => number
}

const MAX_IMAGES = 10
const FALLBACK_OPTION = "Variante"

const toNumber = (value: unknown): number | null => {
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : Number(value)
  return Number.isFinite(n) ? n : null
}

/** Testo semplice dalla descrizione HTML di CJ (niente script, immagini o stili). */
export const plainDescription = (html: string | null | undefined): string =>
  (html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 5000)

export const slugify = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "")

/** Giacenza della variante nel paese di partenza (0 se CJ non la indica). */
export const stockIn = (variant: CjVariantData, countryCode: string): number => {
  const row = (variant.inventories ?? []).find((i) => i.countryCode?.toUpperCase() === countryCode.toUpperCase())
  return Math.max(0, Math.floor(toNumber(row?.totalInventory ?? row?.cjInventory) ?? 0))
}

/** Opzioni e valori per ogni variante, garantendo combinazioni uniche. */
export const deriveOptions = (
  product: Pick<CjProductData, "productKeyEn" | "variants">
): { options: { title: string; values: string[] }[]; perVariant: Record<string, string>[] } => {
  const names = (product.productKeyEn ?? "")
    .split("-")
    .map((n) => n.trim())
    .filter(Boolean)
  const split = product.variants.map((v) => (v.variantKey ?? "").split("-").map((p) => p.trim()))
  const structured =
    names.length > 0 &&
    split.every((parts) => parts.length === names.length && parts.every(Boolean)) &&
    new Set(split.map((parts) => parts.join("\u0000"))).size === split.length

  if (structured) {
    const perVariant = split.map((parts) => Object.fromEntries(names.map((name, i) => [name, parts[i]])))
    return {
      options: names.map((name) => ({ title: name, values: [...new Set(perVariant.map((pv) => pv[name]))] })),
      perVariant,
    }
  }

  const seen = new Map<string, number>()
  const values = product.variants.map((v) => {
    const base = (v.variantKey || v.variantNameEn || v.variantSku || v.vid).trim()
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return count === 1 ? base : `${base} (${count})`
  })
  return {
    options: [{ title: FALLBACK_OPTION, values }],
    perVariant: values.map((value) => ({ [FALLBACK_OPTION]: value })),
  }
}

export const mapCjProduct = (cj: CjProductData, options: MapOptions): MappedCjProduct => {
  if (!cj?.pid) throw new Error("Prodotto CJ senza pid")
  if (!cj.variants?.length) throw new Error(`Prodotto CJ ${cj.pid} senza varianti`)

  const title = (cj.productNameEn ?? "").trim().slice(0, 255) || cj.productSku || cj.pid
  const handle = `${slugify(title) || "prodotto"}-${cj.pid.slice(-6).toLowerCase()}`
  const images = [
    ...new Set(
      [cj.bigImage, ...(cj.productImageSet ?? []), ...cj.variants.map((v) => v.variantImage)].filter(
        (url): url is string => typeof url === "string" && /^https?:\/\//.test(url)
      )
    ),
  ].slice(0, MAX_IMAGES)

  const { options: productOptions, perVariant } = deriveOptions(cj)

  const variants: MappedCjVariant[] = cj.variants.map((v) => {
    const cost = toNumber(v.variantSellPrice)
    if (cost === null) throw new Error(`Variante CJ ${v.vid} senza prezzo`)
    return {
      cj_vid: v.vid,
      cj_sku: v.variantSku ?? null,
      cost_usd: cost,
      weight_g: toNumber(v.variantWeight),
      stock: stockIn(v, options.fromCountryCode),
      sku: v.variantSku || `CJ-${v.vid}`,
      shipping_usd: options.shippingByVid?.[v.vid]?.usd ?? null,
      shipping_logistic: options.shippingByVid?.[v.vid]?.logistic ?? null,
    }
  })

  return {
    product: {
      title,
      handle,
      description: plainDescription(cj.description),
      status: options.status,
      thumbnail: images[0],
      images: images.map((url) => ({ url })),
      weight: toNumber(cj.productWeight) ?? undefined,
      shipping_profile_id: options.shippingProfileId,
      sales_channels: options.salesChannelIds.map((id) => ({ id })),
      category_ids: [...new Set(options.categoryIds ?? [])],
      ...(options.collectionId ? { collection_id: options.collectionId } : {}),
      options: productOptions,
      variants: cj.variants.map((v, i) => ({
        title: Object.values(perVariant[i]).join(" / "),
        sku: variants[i].sku,
        options: perVariant[i],
        prices: [
          {
            amount: options.priceFor ? options.priceFor(variants[i]) : retailPriceEur(variants[i].cost_usd, options.pricing),
            currency_code: "eur",
          },
        ],
        manage_inventory: true as const,
        allow_backorder: false as const,
        weight: variants[i].weight_g ?? undefined,
        metadata: { cj_vid: v.vid },
      })),
      metadata: { source: "cjdropshipping" as const, cj_pid: cj.pid },
    },
    variants,
  }
}
