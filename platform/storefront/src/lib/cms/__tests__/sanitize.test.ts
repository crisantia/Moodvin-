import { describe, expect, it } from "vitest"
import { sanitizeCmsHtml } from "../sanitize"

describe("sanitizeCmsHtml", () => {
  it("lascia l'HTML normale di Lexical", () => {
    const html = '<h2>Titolo</h2><p>Testo <strong>forte</strong> e <a href="/store">link</a></p><ul><li>uno</li></ul>'
    expect(sanitizeCmsHtml(html)).toBe(html)
  })
  it("toglie script, iframe, eventi, style e link javascript/data", () => {
    const dirty =
      '<p onclick="x()" style="color:red">a</p><script>alert(1)</script><iframe src="x"></iframe>' +
      '<a href="javascript:alert(1)">b</a><a href=javascript:alert(2)>c</a><img src="data:text/html,x" onerror=alert(3)>'
    const clean = sanitizeCmsHtml(dirty)
    expect(clean).not.toMatch(/script|iframe|onclick|onerror|style=|javascript:|data:/i)
    expect(clean).toContain(">a</p>")
    expect(clean).toContain(">b</a>")
  })
})
