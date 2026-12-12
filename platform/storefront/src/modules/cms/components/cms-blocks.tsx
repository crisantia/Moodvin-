import type { CmsBlock } from "@/lib/cms/schema"
import BannerRowBlock from "../blocks/banner-row"
import CategoryGridBlock from "../blocks/category-grid"
import HeroBlock from "../blocks/hero"
import ImageTextBlock from "../blocks/image-text"
import ProductCarouselBlock from "../blocks/product-carousel"
import RichTextBlock from "../blocks/rich-text"
import UspBarBlock from "../blocks/usp-bar"

type Props = {
  blocks: CmsBlock[]
  countryCode: string
  /** La prima immagine è quella principale della pagina (LCP): caricata con priorità. */
  prioritizeFirst?: boolean
}

/** Disegna i blocchi del CMS nell'ordine scelto dal redattore. */
const CmsBlocks = ({ blocks, countryCode, prioritizeFirst = false }: Props) => (
  <>
    {blocks.map((block, index) => {
      const key = block.id ?? `${block.blockType}-${index}`
      switch (block.blockType) {
        case "hero":
          return <HeroBlock key={key} block={block} priority={prioritizeFirst && index === 0} />
        case "bannerRow":
          return <BannerRowBlock key={key} block={block} />
        case "productCarousel":
          return <ProductCarouselBlock key={key} block={block} countryCode={countryCode} />
        case "categoryGrid":
          return <CategoryGridBlock key={key} block={block} />
        case "imageText":
          return <ImageTextBlock key={key} block={block} />
        case "richText":
          return <RichTextBlock key={key} block={block} />
        case "uspBar":
          return <UspBarBlock key={key} block={block} />
      }
    })}
  </>
)

export default CmsBlocks
