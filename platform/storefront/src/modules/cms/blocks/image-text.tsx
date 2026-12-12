import { BRAND } from "@/lib/brand"
import { sanitizeCmsHtml } from "@/lib/cms/sanitize"
import type { CmsBlockOf } from "@/lib/cms/schema"
import { clx } from "@medusajs/ui"
import CmsLink from "../components/cms-link"
import CmsPicture from "../components/cms-picture"

/** Immagine sopra e testo sotto sul telefono; affiancati da tablet in su. */
const ImageTextBlock = ({ block }: { block: CmsBlockOf<"imageText"> }) => (
  <section className="content-container py-8 small:py-16" data-testid="cms-image-text">
    <div className="grid grid-cols-1 items-center gap-6 small:grid-cols-2 small:gap-12">
      <div className={clx("aspect-[4/3] overflow-hidden rounded-lg bg-neutral-100", block.imagePosition === "right" && "small:order-2")}>
        <CmsPicture image={block.image} />
      </div>
      <div className="flex flex-col gap-4">
        {block.title && <h2 className="text-2xl font-semibold text-ui-fg-base small:text-3xl">{block.title}</h2>}
        {block.bodyHtml && <div className="cms-prose" dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(block.bodyHtml) }} />}
        {block.cta?.label && block.cta.href && (
          <CmsLink
            href={block.cta.href}
            className="inline-flex min-h-11 w-fit items-center rounded-full px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
            style={{ backgroundColor: BRAND.colors.coral }}
          >
            {block.cta.label}
          </CmsLink>
        )}
      </div>
    </div>
  </section>
)

export default ImageTextBlock
