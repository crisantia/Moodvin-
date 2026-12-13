import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import HeroPanel from "@/modules/common/components/ui/hero-panel"
import { buttonStyles } from "@/modules/common/components/ui/styles"
import { useTranslations } from "next-intl"
import Image from "next/image"

/** Hero predefinito (CMS spento o home non pubblicata), stesso stile dell'hero del CMS. */
const Hero = () => {
  const t = useTranslations("hero")
  return (
    <HeroPanel
      titleAs="h1"
      media={
        <Image src="/hero-image.jpg" alt={t("imageAlt")} fill sizes="100vw" quality={80} priority className="object-cover" />
      }
      eyebrow={t("eyebrow")}
      title={t("title")}
      subtitle={t("subtitle")}
      action={
        <LocalizedClientLink href="/store" className={buttonStyles()} data-testid="hero-shop-link">
          {t("cta")}
        </LocalizedClientLink>
      }
    />
  )
}

export default Hero
