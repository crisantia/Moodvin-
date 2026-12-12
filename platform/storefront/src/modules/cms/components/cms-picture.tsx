import { imageUrl } from "@/lib/cms/resolve"
import type { CmsMedia } from "@/lib/cms/schema"
import { clx } from "@medusajs/ui"

type Props = {
  image: CmsMedia
  /** Immagine dedicata al telefono (facoltativa): altrimenti la misura "mobile" di quella principale. */
  mobileImage?: CmsMedia | null
  className?: string
  /** Prima immagine della pagina (LCP): caricata subito e con priorità. */
  priority?: boolean
  sizes?: string
}

/**
 * Immagine CMS responsive, mobile first: il telefono scarica solo la versione
 * piccola (800 px), tablet e computer quelle grandi. Le immagini sono già WebP.
 */
const CmsPicture = ({ image, mobileImage, className, priority = false }: Props) => {
  const mobile = imageUrl(mobileImage ?? image, "mobile")
  const tablet = imageUrl(image, "tablet")
  const desktop = imageUrl(image, "desktop")
  const alt = (mobileImage ?? image).alt ?? image.alt ?? ""
  return (
    <picture>
      <source media="(min-width: 1280px)" srcSet={desktop} />
      <source media="(min-width: 768px)" srcSet={tablet} />
      {/* eslint-disable-next-line @next/next/no-img-element -- art direction per dispositivo, immagini già ottimizzate dal CMS */}
      <img
        src={mobile}
        alt={alt}
        width={(mobileImage ?? image).width ?? undefined}
        height={(mobileImage ?? image).height ?? undefined}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding={priority ? "sync" : "async"}
        className={clx("h-full w-full object-cover", className)}
      />
    </picture>
  )
}

export default CmsPicture
