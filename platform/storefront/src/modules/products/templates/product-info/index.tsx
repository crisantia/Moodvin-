import { HttpTypes } from "@medusajs/types"
import { Heading, Text } from "@medusajs/ui"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"

type ProductInfoProps = {
  product: HttpTypes.StoreProduct
}

const ProductInfo = ({ product }: ProductInfoProps) => {
  return (
    <div id="product-info">
      <div className="flex flex-col gap-y-2 w-full">
        <Heading
          level="h1"
          className="text-2xl leading-tight font-semibold text-balance text-ui-fg-base xsmall:text-3xl small:text-[2rem]"
          data-testid="product-title"
        >
          {product.title}
        </Heading>

        <Text
          className="text-base text-ui-fg-subtle whitespace-pre-line small:text-lg"
          data-testid="product-description"
        >
          {product.subtitle}
        </Text>
      </div>
    </div>
  )
}

export default ProductInfo
