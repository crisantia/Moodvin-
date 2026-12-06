import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { Container, Text } from "@medusajs/ui"
import { getTranslations } from "next-intl/server"

/**
 * Checkout come ospite (negozio privati): avviso leggero invece del banner di login.
 * Chi ha un account può accedere per usare gli indirizzi salvati; gli altri continuano.
 */
export default async function GuestNotice() {
  const t = await getTranslations("checkout.guest")

  return (
    <Container className="flex flex-col gap-2 xsmall:flex-row xsmall:items-center xsmall:justify-between" data-testid="guest-notice">
      <div>
        <Text className="font-medium text-ui-fg-base">{t("title")}</Text>
        <Text className="text-sm text-ui-fg-subtle">{t("body")}</Text>
      </div>
      <LocalizedClientLink
        href="/account?view=log-in"
        className="shrink-0 text-sm font-medium text-ui-fg-interactive underline-offset-4 hover:underline"
        data-testid="guest-login-link"
      >
        {t("login")}
      </LocalizedClientLink>
    </Container>
  )
}
