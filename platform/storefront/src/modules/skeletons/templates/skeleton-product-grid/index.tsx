import repeat from "@/lib/util/repeat"
import SkeletonProductPreview from "@/modules/skeletons/components/skeleton-product-preview"
import { productGridStyles } from "@/modules/common/components/ui/styles"

const SkeletonProductGrid = ({ count = 8 }: { count?: number }) => {
  const countToRender = Math.min(count, 8)

  return (
    <ul
      className={productGridStyles({ bleed: true })}
      data-testid="products-list-loader"
    >
      {repeat(countToRender).map((index) => (
        <li key={index}>
          <SkeletonProductPreview />
        </li>
      ))}
    </ul>
  )
}

export default SkeletonProductGrid
