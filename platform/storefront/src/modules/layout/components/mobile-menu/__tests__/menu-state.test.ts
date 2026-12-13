import { describe, expect, it } from "vitest"
import { initialMenuState, menuReducer, type MenuState } from "../menu-state"

const opened: MenuState = { open: true, view: { kind: "root" } }

describe("menuReducer", () => {
  it("parte chiuso sull'elenco principale", () => {
    expect(initialMenuState).toEqual({ open: false, view: { kind: "root" } })
  })

  it("si apre dal pulsante hamburger", () => {
    expect(menuReducer(initialMenuState, { type: "open" })).toEqual(opened)
    expect(menuReducer(initialMenuState, { type: "openChange", open: true })).toEqual(opened)
  })

  it("Esc / clic fuori / chiudi (onOpenChange false) chiude e torna all'elenco", () => {
    const inCategory = menuReducer(opened, { type: "showCategory", id: "pcat_1" })
    expect(menuReducer(inCategory, { type: "openChange", open: false })).toEqual(initialMenuState)
  })

  it("cambiando pagina il menu si chiude", () => {
    const inPrefs = menuReducer(opened, { type: "showPreferences" })
    expect(menuReducer(inPrefs, { type: "routeChange" })).toEqual(initialMenuState)
  })

  it("cambio pagina a menu chiuso: stesso oggetto (nessun nuovo render)", () => {
    expect(menuReducer(initialMenuState, { type: "routeChange" })).toBe(initialMenuState)
  })

  it("mostra sottocategorie e preferenze, poi torna indietro", () => {
    const inCategory = menuReducer(opened, { type: "showCategory", id: "pcat_1" })
    expect(inCategory.view).toEqual({ kind: "category", id: "pcat_1" })
    const inPrefs = menuReducer(inCategory, { type: "showPreferences" })
    expect(inPrefs.view).toEqual({ kind: "preferences" })
    expect(menuReducer(inPrefs, { type: "back" })).toEqual(opened)
  })

  it("indietro sull'elenco principale non cambia nulla", () => {
    expect(menuReducer(opened, { type: "back" })).toBe(opened)
  })

  it("le viste interne non aprono un menu chiuso", () => {
    expect(menuReducer(initialMenuState, { type: "showCategory", id: "x" })).toBe(initialMenuState)
    expect(menuReducer(initialMenuState, { type: "showPreferences" })).toBe(initialMenuState)
  })
})
