import { clx } from "@medusajs/ui"
import { useTranslations } from "next-intl"

type SearchFormProps = {
  /** Lingua corrente: il form va a /<lingua>/search. */
  locale: string
  defaultValue?: string
  className?: string
}

/** Plain GET form so search works without JavaScript and for browser agents. */
const SearchForm = ({
  locale,
  defaultValue,
  className,
}: SearchFormProps) => {
  const t = useTranslations("search")
  return (
  <form
    role="search"
    method="get"
    action={`/${locale}/search`}
    className={clx("flex gap-2", className)}
    {...{
      toolname: "search_products",
      tooldescription: "Search the store's products by keyword",
    }}
  >
    <label htmlFor="search-q" className="sr-only">
      {t("title")}
    </label>
    <input
      id="search-q"
      type="search"
      name="q"
      defaultValue={defaultValue}
      placeholder={t("placeholder")}
      className="flex-1 h-10 px-4 border rounded-full border-ui-border-base bg-ui-bg-field txt-compact-medium"
    />
    <button
      type="submit"
      className="h-10 px-4 rounded-full bg-neutral-900 text-white text-sm hover:bg-neutral-800"
    >
      {t("submit")}
    </button>
  </form>
  )
}

export default SearchForm
