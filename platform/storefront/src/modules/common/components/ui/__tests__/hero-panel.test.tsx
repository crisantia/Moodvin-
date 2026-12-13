import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import HeroPanel from "../hero-panel"

describe("HeroPanel", () => {
  it("occhiello, titolo grande e azione; i token di dimensione non vengono scartati", () => {
    const html = renderToStaticMarkup(
      <HeroPanel media={<span data-media />} eyebrow="Nuova collezione" title="Essenziali" action={<span data-action>Acquista</span>} />
    )
    // regressione: clx (tailwind-merge) toglieva text-display-sm/text-caption accanto a text-brand-*
    expect(html).toMatch(/<h2 class="[^"]*text-display-sm[^"]*small:text-display[^"]*text-brand-ink/)
    expect(html).toMatch(/<p class="[^"]*text-caption[^"]*tracking-eyebrow[^"]*">Nuova collezione<\/p>/)
    expect(html).toContain("data-media")
    expect(html).toContain('<div class="mt-1.5"><span data-action="true">Acquista</span></div>')
  })

  it("h1 per l'hero predefinito, tono chiaro su foto scura, centrato", () => {
    const html = renderToStaticMarkup(<HeroPanel media={null} title="Titolo" titleAs="h1" tone="light" align="center" />)
    expect(html).toMatch(/<h1 class="[^"]*text-white/)
    expect(html).toContain("items-center text-center")
    expect(html).toContain("from-black/55")
  })
})
