import { InformationCircleSolid } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"

/**
 * Dati aggiuntivi del prodotto. La disponibilità non sta più qui: la mostrano
 * il selettore (B2C) e la lista varianti (B2B) per ogni variante, perché la
 * somma delle giacenze di tutte le varianti era fuorviante.
 */
const ProductFacts = ({ product }: { product: HttpTypes.StoreProduct }) => {
  if (!product.mid_code) {
    return null
  }

  return (
    <span className="flex items-center gap-x-2 text-neutral-600 text-sm">
      <InformationCircleSolid />
      MID: {product.mid_code}
    </span>
  )
}

export default ProductFacts
