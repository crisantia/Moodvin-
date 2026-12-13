import { describe, expect, it } from "vitest"
import { renderWithIntl } from "@/test/render"
import SectionHeader from "../section-header"

describe("SectionHeader", () => {
  it("titolo in maiuscoletto e \"Vedi tutti\" sottolineato", async () => {
    const html = await renderWithIntl(<SectionHeader title="I più amati" viewAll={{ href: "/store", label: "Vedi tutti" }} />)
    expect(html).toMatch(/<h2 class="[^"]*uppercase[^"]*tracking-caps[^"]*">I più amati<\/h2>/)
    expect(html).toMatch(/<a [^>]*href="\/it\/store"[^>]*>Vedi tutti<\/a>/)
    expect(html).toContain("underline")
  })

  it("senza link", async () => {
    const html = await renderWithIntl(<SectionHeader title="Categorie" as="h3" />)
    expect(html).toContain("<h3")
    expect(html).not.toContain("<a ")
  })

  it("senza titolo né link non mostra nulla", async () => {
    expect(await renderWithIntl(<SectionHeader />)).toBe("")
  })
})
