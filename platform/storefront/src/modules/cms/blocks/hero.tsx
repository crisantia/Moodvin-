import type { CmsBlockOf } from "@/lib/cms/schema"
import HeroPanel from "@/modules/common/components/ui/hero-panel"
import { buttonStyles } from "@/modules/common/components/ui/styles"
import CmsLink from "../components/cms-link"
import CmsPicture from "../components/cms-picture"

/** Hero del CMS. h2: l'h1 della pagina resta uno solo anche con più hero. */
const HeroBlock = ({ block, priority }: { block: CmsBlockOf<"hero">; priority?: boolean }) => {
  // theme "light" = testo chiaro su foto scura
  const tone = block.theme === "light" ? "light" : "dark"
  return (
    <HeroPanel
      testId="cms-hero"
      media={<CmsPicture image={block.image} mobileImage={block.mobileImage} priority={priority} />}
      eyebrow={block.eyebrow}
      title={block.title}
      subtitle={block.subtitle}
      align={block.align === "center" ? "center" : "left"}
      tone={tone}
      action={
        block.cta?.label && block.cta.href ? (
          <CmsLink
            href={block.cta.href}
            className={buttonStyles({ variant: tone === "light" ? "inverse" : "ink" })}
            data-testid="cms-hero-cta"
          >
            {block.cta.label}
          </CmsLink>
        ) : undefined
      }
    />
  )
}

export default HeroBlock
