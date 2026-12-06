import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"

const StoreBreadcrumbItem = ({
  title,
  handle,
}: {
  title: string
  handle?: string
}) => {
  return (
    <li className="text-neutral-500">
      <LocalizedClientLink
        className="hover:text-neutral-900"
        href={handle ? `${handle}` : "/store"}
      >
        {title}
      </LocalizedClientLink>
    </li>
  )
}

const StoreBreadcrumb = () => {
  const t = useTranslations("store.breadcrumb")
  return (
    <ul className="flex items-center gap-x-3 text-sm">
      <StoreBreadcrumbItem title={t("products")} key="base" />
      <span className="text-neutral-500">{">"}</span>
      <StoreBreadcrumbItem title={t("all")} handle="/store" />
    </ul>
  )
}

export default StoreBreadcrumb
