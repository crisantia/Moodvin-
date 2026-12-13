import { describe, expect, it } from "vitest"
import { renderWithIntl } from "@/test/render"
import PreferencesSummaryBox from "../preferences-summary-box"

const summary = { country: "Italia", language: "Italiano", currency: "€" }

describe("PreferencesSummaryBox (menu mobile)", () => {
  it("mostra \"Italia · Italiano · €\" e \"Cambia\"", async () => {
    const html = await renderWithIntl(<PreferencesSummaryBox summary={summary} onChange={() => undefined} />)
    expect(html).toContain("Italia · Italiano · €")
    expect(html).toContain(">Cambia<")
    expect(html).toContain(">Paese e lingua<")
  })

  it("nome accessibile con paese e lingua per esteso, area di tocco 48px", async () => {
    const html = await renderWithIntl(<PreferencesSummaryBox summary={summary} onChange={() => undefined} />)
    expect(html).toContain('aria-label="Paese e lingua: Italia, Italiano. Cambia"')
    expect(html).toMatch(/<button[^>]*class="[^"]*h-12/)
  })

  it("tradotto nelle altre lingue", async () => {
    const html = await renderWithIntl(
      <PreferencesSummaryBox summary={{ country: "Deutschland", language: "Deutsch", currency: "€" }} onChange={() => undefined} />,
      "de"
    )
    expect(html).toContain(">Ändern<")
    expect(html).toContain('aria-label="Land und Sprache: Deutschland, Deutsch. Ändern"')
  })
})
