import { describe, expect, it } from "vitest"
import { renderWithIntl } from "@/test/render"
import SalePrice from ".."

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()

describe("SalePrice variant card", () => {
  it("prezzo pieno: inchiostro, nessuno sconto", async () => {
    const html = await renderWithIntl(
      <SalePrice amount={29.9} original={null} currencyCode="eur" omnibus variant="card" testId="price" />
    )
    expect(html).toContain('data-testid="price"')
    expect(html).toMatch(/class="text-nav [^"]*text-brand-ink"[^>]*data-testid="price"/)
    expect(html).not.toContain("text-brand-sale")
    expect(html).not.toContain("discount-badge")
    expect(text(html)).toContain("29,90")
  })

  it("in saldo (B2C, Omnibus): corallo scuro, -% come testo, riferimento 30 giorni barrato", async () => {
    const html = await renderWithIntl(
      <SalePrice amount={30} original={40} lowestPrior={40} currencyCode="eur" omnibus variant="card" testId="price" />
    )
    expect(html).toContain("text-brand-sale")
    expect(html).toContain('data-testid="discount-badge"')
    // niente "pillola" rossa nella scheda
    expect(html).not.toContain("bg-red-600")
    expect(html).toMatch(/<s[^>]*data-testid="reference-price"[^>]*>40,00/)
    expect(text(html)).toContain("Prezzo più basso negli ultimi 30 giorni:")
    expect(text(html)).toContain("Sconto del 25%")
    // nella scheda niente "Risparmi …"
    expect(html).not.toContain('data-testid="savings"')
  })

  it("Omnibus: se il prezzo minimo dei 30 giorni non è più alto, nessuno sconto annunciato", async () => {
    const html = await renderWithIntl(
      <SalePrice amount={30} original={40} lowestPrior={30} currencyCode="eur" omnibus variant="card" />
    )
    expect(html).not.toContain("discount-badge")
    expect(html).not.toContain("reference-price")
  })

  it("B2B (senza Omnibus): riferimento \"Prima:\" sul prezzo di listino", async () => {
    const html = await renderWithIntl(
      <SalePrice amount={80} original={100} currencyCode="eur" omnibus={false} variant="card" />
    )
    expect(text(html)).toContain("Prima:")
    expect(html).toMatch(/data-testid="reference-price"[^>]*>100,00/)
  })

  it("la variante predefinita (pagina prodotto) resta invariata: badge e risparmio", async () => {
    const html = await renderWithIntl(<SalePrice amount={30} original={40} lowestPrior={40} currencyCode="eur" omnibus />)
    expect(html).toContain("bg-red-600")
    expect(html).toContain('data-testid="savings"')
  })
})
