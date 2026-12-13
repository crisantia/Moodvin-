/**
 * Stato del menu mobile come reducer puro (testato in __tests__): apertura,
 * vista corrente (elenco, sottocategorie, paese e lingua) e chiusura su Esc,
 * clic sullo sfondo o cambio pagina. Il componente lo usa con useReducer.
 */

export type MenuView = { kind: "root" } | { kind: "category"; id: string } | { kind: "preferences" }

export type MenuState = { open: boolean; view: MenuView }

export type MenuAction =
  | { type: "open" }
  | { type: "close" }
  /** Radix Dialog: Esc, clic fuori o pulsante chiudi passano da onOpenChange. */
  | { type: "openChange"; open: boolean }
  | { type: "routeChange" }
  | { type: "showCategory"; id: string }
  | { type: "showPreferences" }
  | { type: "back" }

export const initialMenuState: MenuState = { open: false, view: { kind: "root" } }

const ROOT: MenuView = { kind: "root" }

export function menuReducer(state: MenuState, action: MenuAction): MenuState {
  switch (action.type) {
    case "open":
      return { open: true, view: ROOT }
    case "openChange":
      return action.open ? { open: true, view: ROOT } : initialMenuState
    case "close":
    case "routeChange":
      // Riaprendo si riparte sempre dall'elenco principale.
      return state.open || state.view.kind !== "root" ? initialMenuState : state
    case "showCategory":
      return state.open ? { ...state, view: { kind: "category", id: action.id } } : state
    case "showPreferences":
      return state.open ? { ...state, view: { kind: "preferences" } } : state
    case "back":
      return state.view.kind === "root" ? state : { ...state, view: ROOT }
  }
}
