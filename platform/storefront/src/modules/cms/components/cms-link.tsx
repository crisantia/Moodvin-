import { resolveLink } from "@/lib/cms/resolve"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import type { CSSProperties, ReactNode } from "react"

type Props = {
  href?: string | null
  className?: string
  style?: CSSProperties
  children: ReactNode
  "data-testid"?: string
}

/** Link da un contenuto CMS: interno con la lingua corrente, esterno in una nuova scheda, oppure nessun link. */
const CmsLink = ({ href, className, style, children, ...rest }: Props) => {
  const link = resolveLink(href)
  if (!link)
    return (
      <div className={className} style={style}>
        {children}
      </div>
    )
  if (link.kind === "external") {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className} style={style} {...rest}>
        {children}
      </a>
    )
  }
  return (
    <LocalizedClientLink href={link.href} className={className} style={style} {...rest}>
      {children}
    </LocalizedClientLink>
  )
}

export default CmsLink
