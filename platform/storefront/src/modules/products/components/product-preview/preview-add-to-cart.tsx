"use client"

import { addToCartEventBus } from "@/lib/data/cart-event-bus"
import { StoreProduct, StoreRegion } from "@medusajs/types"
import { cx, iconButtonStyles } from "@/modules/common/components/ui/styles"
import { BagIcon } from "@/modules/common/icons/line-icons"
import Spinner from "@/modules/common/icons/spinner"
import { useTranslations } from "next-intl"
import { useState } from "react"

const PreviewAddToCart = ({
  product,
  region,
}: {
  product: StoreProduct
  region: StoreRegion
}) => {
  const t = useTranslations("product")
  const [isAdding, setIsAdding] = useState(false)

  const handleAddToCart = async () => {
    if (!product?.variants?.[0]?.id) return null

    setIsAdding(true)

    addToCartEventBus.emitCartAdd({
      lineItems: [
        {
          productVariant: {
            ...product?.variants?.[0],
            product,
          },
          quantity: 1,
        },
      ],
      regionId: region.id,
    })

    setIsAdding(false)
  }
  return (
    <button
      type="button"
      className={cx(iconButtonStyles, "hover:bg-white disabled:opacity-60")}
      aria-label={t("addToCartLabel", { title: product.title ?? "" })}
      title={t("addToCartLabel", { title: product.title ?? "" })}
      onClick={(e) => {
        e.preventDefault()
        handleAddToCart()
      }}
      disabled={isAdding}
      data-testid="preview-add-to-cart"
    >
      {isAdding ? <Spinner /> : <BagIcon size={18} />}
    </button>
  )
}

export default PreviewAddToCart
