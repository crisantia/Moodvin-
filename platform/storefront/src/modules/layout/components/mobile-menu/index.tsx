import type { Locale } from "@/i18n/locales"
import { listCategories } from "@/lib/data/categories"
import type { CountryOption } from "@/lib/regions/country-options"
import MobileMenu from "./mobile-menu"

/** Menu del telefono con le stesse categorie del MegaMenu desktop (stessa fonte dati, in cache). */
export async function MobileMenuWrapper({
  countries,
  locales,
}: {
  countries: CountryOption[]
  locales: readonly Locale[]
}) {
  const categories = await listCategories().catch(() => [])

  return <MobileMenu categories={categories} countries={countries} locales={locales} />
}

export default MobileMenuWrapper
