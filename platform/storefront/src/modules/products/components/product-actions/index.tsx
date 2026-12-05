"use client"

import { useSession } from "@/lib/context/session-context"
import { getProductsById } from "@/lib/data/products"
import { usePublicStore } from "@/lib/stores/public-store"
import { HttpTypes } from "@medusajs/types"
import { useEffect, useState } from "react"
import ProductVariantsTable from "../product-variants-table"
import VariantPicker from "../variant-picker"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
}

/**
 * Acquisto dalla pagina prodotto. L'esperienza dipende dal negozio:
 * - privati (B2C): selettore varianti con un "Aggiungi al carrello";
 * - aziende (B2B): lista varianti con quantità per ognuna (ordine multiplo).
 */
export default function ProductActions({
  product,
  region,
}: ProductActionsProps) {
  const store = usePublicStore()
  const { customer } = useSession()
  const customerId = customer?.id
  const [customerPrices, setCustomerPrices] = useState<{
    customerId: string
    variants: HttpTypes.StoreProductVariant[]
  } | null>(null)

  // The page is statically rendered with anonymous prices, so signed-in
  // company buyers get their customer group prices after hydration.
  useEffect(() => {
    if (!customerId) {
      return
    }

    getProductsById({ ids: [product.id], regionId: region.id })
      .then(([priced]) =>
        setCustomerPrices({
          customerId,
          variants: priced?.variants ?? [],
        })
      )
      .catch(() => {})
  }, [customerId, product.id, region.id])

  const pricedProduct: HttpTypes.StoreProduct =
    customerId && customerPrices?.customerId === customerId
      ? {
          ...product,
          variants: (product.variants ?? []).map((variant) => ({
            ...variant,
            calculated_price:
              customerPrices.variants.find((v) => v.id === variant.id)
                ?.calculated_price ?? variant.calculated_price,
          })),
        }
      : product

  return store.id === "b2b" ? (
    <ProductVariantsTable product={pricedProduct} region={region} />
  ) : (
    <VariantPicker product={pricedProduct} region={region} />
  )
}
