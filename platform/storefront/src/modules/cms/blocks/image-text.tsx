import { sanitizeCmsHtml } from "@/lib/cms/sanitize"
import type { CmsBlockOf } from "@/lib/cms/schema"
import { clx } from "@medusajs/ui"
import CmsLink from "../components/cms-link"
import CmsPicture from "../components/cms-picture"
import { buttonStyles } from "@/modules/common/components/ui/styles"

/** Immagine sopra e testo sotto sul telefono; affiancati da tablet in su. */
const ImageTextBlock = ({ block }: { block: CmsBlockOf<"imageText"> }) => (
  <section className="content-container py-10 small:py-16" data-testid="cms-image-text">
    <div className="grid grid-cols-1 items-center gap-6 small:grid-cols-2 small:gap-12">
      <div className={clx("aspect-[4/5] overflow-hidden bg-brand-mist xsmall:aspect-[4/3]", block.imagePosition === "right" && "small:order-2")}>
        <CmsPicture image={block.image} />
      </div>
      <div className="flex flex-col gap-4">
        {block.title && <h2 className="text-title font-medium text-brand-ink small:text-display-sm">{block.title}</h2>}
        {block.bodyHtml && <div className="cms-prose" dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(block.bodyHtml) }} />}
        {block.cta?.label && block.cta.href && (
          <CmsLink
            href={block.cta.href}
            className={clx("mt-1", buttonStyles())}
          >
            {block.cta.label}
          </CmsLink>
        )}
      </div>
    </div>
  </section>
)

export default ImageTextBlock
