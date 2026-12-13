import { describe, expect, it } from "vitest"
import { renderWithIntl } from "@/test/render"
import ProductCard, { type ProductCardProps } from ".."

const base: ProductCardProps = {
  href: "/products/ciotola",
  title: "Ciotola in acciaio",
  stock: { kind: "in_stock", label: "Disponibile" },
  price: { amount: 19.9, original: null, lowestPrior: null, currencyCode: "eur", omnibus: true, taxIncluded: true },
}

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()

describe("ProductCard", () => {
  it("link localizzato, immagine 4:5 su grigio chiaro, nome e prezzo", async () => {
    const html = await renderWithIntl(<ProductCard {...base} />)
    expect(html).toContain('href="/it/products/ciotola"')
    expect(html).toContain("aspect-[4/5]")
    expect(html).toContain("bg-brand-mist")
    expect(html).toContain('data-testid="product-title"')
    expect(text(html)).toContain("Ciotola in acciaio")
    expect(text(html)).toContain("19,90")
    expect(text(html)).toContain("IVA inclusa")
  })

  it("senza bordi, ombre o angoli arrotondati", async () => {
    const html = await renderWithIntl(<ProductCard {...base} />)
    expect(html).not.toMatch(/shadow-|rounded-lg|border /)
  })

  it("disponibile: stato solo per i lettori di schermo", async () => {
    const html = await renderWithIntl(<ProductCard {...base} />)
    expect(html).toMatch(/class="sr-only"[^>]*data-testid="product-stock"/)
  })

  it("ultimi pezzi: stato visibile in corallo scuro", async () => {
    const html = await renderWithIntl(<ProductCard {...base} stock={{ kind: "low", label: "Ultimi 2 pezzi disponibili" }} />)
    expect(html).toMatch(/class="text-brand-sale"[^>]*data-testid="product-stock"/)
    expect(text(html)).toContain("Ultimi 2 pezzi disponibili")
  })

  it("prezzi B2B senza IVA", async () => {
    const html = await renderWithIntl(
      <ProductCard {...base} price={{ ...base.price!, omnibus: false, taxIncluded: false }} />
    )
    expect(text(html)).toContain("IVA esclusa")
  })

  it("saldo ed etichette offerta discrete", async () => {
    const html = await renderWithIntl(
      <ProductCard
        {...base}
        price={{ ...base.price!, amount: 15, original: 20, lowestPrior: 20 }}
        badges={[{ kind: "buyget", buy: 2, get: 1, total: 3, percent: 100 }]}
      />
    )
    expect(html).toContain('data-testid="discount-badge"')
    expect(html).toContain('data-testid="offer-badges"')
    expect(html).not.toContain("bg-red-600")
  })

  it("rientro del testo solo nelle griglie a tutta larghezza", async () => {
    expect(await renderWithIntl(<ProductCard {...base} bleed />)).toContain("px-3 small:px-0")
    expect(await renderWithIntl(<ProductCard {...base} />)).not.toContain("px-3 small:px-0")
  })

  it("azione sull'immagine (aggiunta rapida)", async () => {
    const html = await renderWithIntl(<ProductCard {...base} action={<button type="button">+</button>} />)
    expect(html).toContain("absolute bottom-1 right-1")
  })
  it("risultati di ricerca: fascia di prezzo come testo e nessuna disponibilità", async () => {
    const html = await renderWithIntl(
      <ProductCard
        href="/products/x"
        title="X"
        price={{ ...base.price!, label: "10,00 € - 20,00 €" }}
      />
    )
    expect(text(html)).toContain("10,00 € - 20,00 €")
    expect(html).not.toContain("product-stock")
  })

  it("\"Da X\" per i prodotti con varianti a prezzi diversi", async () => {
    const html = await renderWithIntl(
      <ProductCard {...base} price={{ ...base.price!, formatAmount: (p) => `Da ${p}` }} />
    )
    expect(text(html)).toContain("Da 19,90")
  })
})
