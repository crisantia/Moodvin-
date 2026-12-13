import type { CmsBlockOf } from "@/lib/cms/schema"
import { clx } from "@medusajs/ui"
import CmsLink from "../components/cms-link"
import CmsPicture from "../components/cms-picture"

/** 1–3 banner: in colonna sul telefono, affiancati da tablet in su. */
const BannerRowBlock = ({ block }: { block: CmsBlockOf<"bannerRow"> }) => (
  <section className="content-container py-6 small:py-10" data-testid="cms-banner-row">
    <ul
      className={clx("grid grid-cols-1 gap-3", {
        "small:grid-cols-2": block.banners.length === 2,
        "small:grid-cols-3": block.banners.length === 3,
      })}
    >
      {block.banners.map((banner, i) => (
        <li key={banner.id ?? i}>
          <CmsLink
            href={banner.href}
            className="group relative block aspect-[4/5] overflow-hidden bg-brand-mist outline-none focus-visible:ring-2 focus-visible:ring-brand-aqua xsmall:aspect-[4/3] small:aspect-[16/9]"
          >
            <CmsPicture image={banner.image} mobileImage={banner.mobileImage} className="transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
            {(banner.title || banner.subtitle) && (
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-black/55 to-transparent p-5 pt-12 text-white small:p-6 small:pt-16">
                {banner.title && <p className="text-xl font-medium leading-tight tracking-[-0.01em]">{banner.title}</p>}
                {banner.subtitle && <p className="text-nav text-white/90">{banner.subtitle}</p>}
              </div>
            )}
          </CmsLink>
        </li>
      ))}
    </ul>
  </section>
)

export default BannerRowBlock
