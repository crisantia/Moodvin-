import { BRAND } from "@/lib/brand"
import type { CmsBlockOf } from "@/lib/cms/schema"
import { clx } from "@medusajs/ui"
import CmsLink from "../components/cms-link"
import CmsPicture from "../components/cms-picture"

const HeroBlock = ({ block, priority }: { block: CmsBlockOf<"hero">; priority?: boolean }) => {
  const light = block.theme === "light"
  return (
    <section
      className="relative w-full overflow-hidden bg-neutral-100 h-[70vh] min-h-[420px] max-h-[820px]"
      data-testid="cms-hero"
    >
      <div className="absolute inset-0">
        <CmsPicture image={block.image} mobileImage={block.mobileImage} priority={priority} />
      </div>
      <div
        className={clx(
          "relative z-1 flex h-full flex-col justify-end gap-4 p-6 pb-10 small:justify-center small:p-16",
          block.align === "center" ? "items-center text-center" : "items-start text-left",
          // velo leggero sul telefono per leggere il testo su qualsiasi foto
          light ? "bg-gradient-to-t from-black/50 via-black/10 to-transparent small:bg-none" : "bg-gradient-to-t from-white/70 via-white/10 to-transparent small:bg-none"
        )}
      >
        {block.eyebrow && (
          <p className={clx("text-xs uppercase tracking-wider", light ? "text-white/90" : "text-neutral-700")}>{block.eyebrow}</p>
        )}
        {/* h2: l'h1 della pagina resta uno solo anche con più hero */}
        <h2
          className={clx(
            "max-w-3xl text-4xl font-semibold leading-tight small:text-6xl",
            light ? "text-white" : "text-ui-fg-base"
          )}
        >
          {block.title}
        </h2>
        {block.subtitle && (
          <p className={clx("max-w-xl text-base small:text-lg", light ? "text-white/90" : "text-ui-fg-subtle")}>{block.subtitle}</p>
        )}
        {block.cta?.label && block.cta.href && (
          <CmsLink
            href={block.cta.href}
            className="mt-2 inline-flex min-h-11 items-center rounded-full px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            style={{ backgroundColor: BRAND.colors.coral }}
            data-testid="cms-hero-cta"
          >
            {block.cta.label}
          </CmsLink>
        )}
      </div>
    </section>
  )
}

export default HeroBlock
