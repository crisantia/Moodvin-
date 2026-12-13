import repeat from "@/lib/util/repeat"
import SkeletonProductPreview from "@/modules/skeletons/components/skeleton-product-preview"
import { productRowStyles } from "@/modules/common/components/ui/styles"

const SkeletonFeaturedProducts = () => {
  return (
    <div className="flex flex-col gap-x-6 bg-white">
      <div className="content-container py-12 small:py-24 bg-white">
        <div className="flex justify-between mb-8">
          <div className="w-10 h-4 bg-neutral-200 rounded-md" />
          <div className="w-10 h-4 bg-neutral-200 rounded-md" />
        </div>

        <ul
          className={productRowStyles}
          data-testid="products-list-loader"
        >
          {repeat(4).map((index) => (
            <li key={index}>
              <SkeletonProductPreview />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default SkeletonFeaturedProducts
