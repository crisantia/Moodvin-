"use client"

import { useLocale } from "next-intl"
import Link from "next/link"
import React from "react"

/**
 * Link Next.js che mantiene la lingua corrente nell'URL (/it/…, /de/…) senza passarla
 * come prop. Il paese non va nell'URL: sta in un cookie (docs/12-multistore-multilingua.md).
 */
const LocalizedClientLink = ({
  children,
  href,
  ...props
}: {
  children?: React.ReactNode
  href: string
  className?: string
  onClick?: () => void
  passHref?: true
  [x: string]: any
}) => {
  const locale = useLocale()

  return (
    <Link href={`/${locale}${href}`} {...props}>
      {children}
    </Link>
  )
}

export default LocalizedClientLink
