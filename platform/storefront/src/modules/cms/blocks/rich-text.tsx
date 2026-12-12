import { sanitizeCmsHtml } from "@/lib/cms/sanitize"
import type { CmsBlockOf } from "@/lib/cms/schema"

const RichTextBlock = ({ block }: { block: CmsBlockOf<"richText"> }) => (
  <section className="content-container py-6 small:py-10" data-testid="cms-rich-text">
    <div className="cms-prose mx-auto max-w-3xl" dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(block.contentHtml) }} />
  </section>
)

export default RichTextBlock
