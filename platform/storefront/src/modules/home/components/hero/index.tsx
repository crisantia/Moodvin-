"use client"

import { BRAND } from "@/lib/brand"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { Heading } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import Image from "next/image"

const Hero = () => {
  const t = useTranslations("hero")
  return (
    <div className="h-[75vh] w-full border-b border-ui-border-base relative bg-neutral-100">
      <Image
        src="/hero-image.jpg"
        alt={t("imageAlt")}
        layout="fill"
        quality={100}
        priority
      />
      <div className="absolute inset-0 z-1 flex flex-col justify-center items-center text-center small:p-32 gap-6">
        <span>
          <p className="text-neutral-600 text-xs uppercase">
            {t("eyebrow")}
          </p>

          <Heading
            level="h1"
            className="text-6xl leading-10 text-ui-fg-base font-normal mt-10 mb-5"
          >
            {t("title")}
          </Heading>

          <p className="leading-10 text-ui-fg-subtle font-normal text-lg">
            {t("subtitle")}
          </p>
        </span>
        <LocalizedClientLink
          href="/store"
          className="rounded-full px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-neutral-900"
          style={{ backgroundColor: BRAND.colors.coral }}
          data-testid="hero-shop-link"
        >
          {t("cta")}
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default Hero
