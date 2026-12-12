/**
 * Categoria Medusa più adatta a un prodotto CJ (funzione pura, testata in
 * __tests__/cj-category-match.unit.spec.ts).
 *
 * Confronta le parole della categoria CJ (in inglese, es. "Pet Supplies / Pet
 * Bowls & Feeders") con nome e handle delle categorie del negozio, anche in
 * italiano grazie a un piccolo dizionario. Vince la categoria con più parole in
 * comune; a parità, la più specifica (foglia). Sotto la soglia non sceglie nulla:
 * meglio nessuna categoria che una sbagliata.
 */

export type CategoryCandidate = {
  id: string
  name: string
  handle?: string | null
  /** true se non ha sottocategorie (più specifica). */
  is_leaf?: boolean
  /** Nome della categoria padre, aiuta con i nomi generici ("Accessori"). */
  parent_name?: string | null
}

export type CategorySuggestion = { id: string; name: string; score: number }

/** Parole che non distinguono una categoria. */
const STOPWORDS = new Set(["and", "e", "di", "per", "the", "for", "with", "supplies", "products", "prodotti", "other", "altri", "accessories", "accessori"])

/** Inglese (CJ) → italiano (negozio): solo i termini più comuni del catalogo. */
const SYNONYMS: Record<string, string[]> = {
  pet: ["animal", "animali", "animale"],
  dog: ["cane", "cani", "cagnolino"],
  cat: ["gatto", "gatti"],
  bowl: ["ciotola", "ciotole"],
  feeder: ["mangiatoia", "ciotola"],
  leash: ["guinzaglio", "guinzagli"],
  collar: ["collare", "collari"],
  harness: ["pettorina", "pettorine"],
  bed: ["cuccia", "cucce", "lettino"],
  toy: ["gioco", "giochi", "giocattolo"],
  grooming: ["toelettatura", "spazzola"],
  clothe: ["abbigliamento", "vestito", "vestiti"],
  clothing: ["abbigliamento", "vestito"],
  carrier: ["trasportino", "trasportini"],
  litter: ["lettiera", "lettiere"],
  scratcher: ["tiragraffi"],
  aquarium: ["acquario", "acquari"],
  bird: ["uccello", "uccelli"],
  fish: ["pesce", "pesci"],
  water: ["acqua"],
  fountain: ["fontanella", "fontana"],
  phone: ["telefono", "smartphone"],
  laptop: ["portatile", "notebook"],
  headphone: ["cuffie", "auricolari"],
  kitchen: ["cucina"],
  home: ["casa"],
  garden: ["giardino"],
}

const ITALIAN_TO_KEY = new Map(Object.entries(SYNONYMS).flatMap(([key, words]) => words.map((w) => [w, key] as const)))

/** Singolare semplice inglese/italiano, sufficiente per abbinare (bowls → bowl, ciotole → ciotola via dizionario). */
const singular = (word: string): string => {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y"
  if (word.length > 3 && word.endsWith("es") && !word.endsWith("ses")) return word.slice(0, -2)
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1)
  return word
}

/** Parole normalizzate in una forma comune (la chiave inglese del dizionario se esiste). */
export const categoryTokens = (text: string | null | undefined): Set<string> => {
  const words = (text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
  const out = new Set<string>()
  for (const word of words) {
    const key = ITALIAN_TO_KEY.get(word) ?? ITALIAN_TO_KEY.get(singular(word)) ?? singular(word)
    out.add(SYNONYMS[key] ? key : ITALIAN_TO_KEY.get(key) ?? key)
  }
  return out
}

/** Soglia minima: almeno due parole in comune, o una sola se è la parte più specifica di CJ. */
const MIN_SCORE = 2

export const suggestCategory = (
  cjCategoryName: string | null | undefined,
  categories: CategoryCandidate[]
): CategorySuggestion | null => {
  const path = (cjCategoryName ?? "").split(/[/>|]/).map((p) => p.trim()).filter(Boolean)
  if (!path.length || !categories.length) return null

  // La parte finale del percorso CJ è la più specifica: pesa il doppio.
  const leafTokens = categoryTokens(path[path.length - 1])
  const allTokens = categoryTokens(path.join(" "))

  let best: (CategorySuggestion & { leaf: boolean }) | null = null
  for (const category of categories) {
    const own = new Set([...categoryTokens(category.name), ...categoryTokens(category.handle?.replace(/-/g, " "))])
    const parent = categoryTokens(category.parent_name)
    let score = 0
    for (const token of own) {
      if (leafTokens.has(token)) score += 2
      else if (allTokens.has(token)) score += 1
    }
    for (const token of parent) if (allTokens.has(token) && !own.has(token)) score += 0.5
    const leaf = category.is_leaf !== false
    const better =
      score > (best?.score ?? 0) || (best !== null && score === best.score && leaf && !best.leaf)
    if (score >= MIN_SCORE && better) best = { id: category.id, name: category.name, score, leaf }
  }
  return best ? { id: best.id, name: best.name, score: best.score } : null
}
