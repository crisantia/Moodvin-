import { describe, expect, it } from "vitest"
import { isRequiredHere, lexicalHasText } from "../../fields/localized"

describe("isRequiredHere", () => {
  it("vuoto: errore solo in italiano", () => {
    expect(isRequiredHere("", "it")).toMatch(/italiano/)
    expect(isRequiredHere("  ", undefined)).toMatch(/italiano/)
    expect(isRequiredHere(null, "de")).toBe(true)
    expect(isRequiredHere("Ciao", "it")).toBe(true)
  })
})

describe("lexicalHasText", () => {
  const doc = (text: string) => ({ root: { children: [{ type: "paragraph", children: [{ type: "text", text }] }] } })
  it("trova testo annidato, ignora paragrafi vuoti", () => {
    expect(lexicalHasText(doc("Ciao"))).toBe(true)
    expect(lexicalHasText(doc("   "))).toBe(false)
    expect(lexicalHasText({ root: { children: [] } })).toBe(false)
    expect(lexicalHasText(null)).toBe(false)
  })
})
