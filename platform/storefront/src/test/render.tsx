import { NextIntlClientProvider } from "next-intl"
import type { ReactElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { loadMessages } from "@/i18n/messages"
import type { Locale } from "@/i18n/locales"

/**
 * Render statico (HTML) di un componente con le traduzioni vere della lingua,
 * per i test dei componenti senza browser.
 */
export async function renderWithIntl(ui: ReactElement, locale: Locale = "it"): Promise<string> {
  const messages = await loadMessages(locale)
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Europe/Rome">
      {ui}
    </NextIntlClientProvider>
  )
}
