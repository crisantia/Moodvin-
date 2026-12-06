import { fetchQuotes } from "@/lib/data/quotes"
import { Heading } from "@medusajs/ui"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import QuotesOverview from "./components/quotes-overview"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account")
  return {
    title: t("meta.quotes.title"),
    description: t("meta.quotes.description"),
  }
}

export default async function Quotes() {
  const { quotes } = await fetchQuotes()
  const t = await getTranslations("account")

  return (
    <div className="w-full" data-testid="quotes-page-wrapper">
      <div className="mb-4">
        <Heading>{t("quotes.title")}</Heading>
      </div>

      <div>
        <QuotesOverview quotes={quotes!} />
      </div>
    </div>
  )
}
