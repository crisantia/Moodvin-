import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import PaymentBadges from ".."

describe("PaymentBadges", () => {
  it("nessun logo: non mostra nulla", () => {
    expect(renderToStaticMarkup(<PaymentBadges badges={[]} label="Metodi accettati" />)).toBe("")
  })

  it("un elemento per logo, con nome accessibile", () => {
    const html = renderToStaticMarkup(<PaymentBadges badges={["visa", "klarna"]} label="Metodi accettati" />)
    expect(html).toContain('aria-label="Metodi accettati"')
    expect(html.match(/<li/g)).toHaveLength(2)
    expect(html).toContain('<span class="sr-only">Visa</span>')
    expect(html).toContain('<span class="sr-only">Klarna</span>')
  })
})
