/**
 * Albero delle categorie per i menu (MegaMenu desktop e menu mobile), dalla
 * lista piatta della Store API. Funzioni pure, testate in __tests__.
 */
type CategoryLike = { id: string; parent_category_id?: string | null }

/** Categorie principali (senza genitore), nell'ordine ricevuto. */
export const topLevelCategories = <T extends CategoryLike>(categories: T[]): T[] =>
  categories.filter((category) => !category.parent_category_id)

/** Figli diretti di una categoria, nell'ordine ricevuto. */
export const childCategories = <T extends CategoryLike>(categories: T[], parentId: string): T[] =>
  categories.filter((category) => category.parent_category_id === parentId)

/** true se la categoria ha almeno un figlio. */
export const hasChildCategories = (categories: CategoryLike[], parentId: string): boolean =>
  categories.some((category) => category.parent_category_id === parentId)
