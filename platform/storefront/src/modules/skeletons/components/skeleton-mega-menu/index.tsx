import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"

export default function SkeletonMegaMenu() {
  const t = useTranslations("nav")
  return (
    <LocalizedClientLink
      className="inline-flex h-11 items-center text-nav font-medium uppercase tracking-label text-brand-ink hover:text-brand-aqua"
      href="/store"
    >
      {t("allProducts")}
    </LocalizedClientLink>
  )
}
