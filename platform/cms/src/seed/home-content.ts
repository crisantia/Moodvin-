import type { Locale } from "../lib/constants"

/**
 * Contenuto iniziale della home: gli stessi testi della home predefinita dello
 * storefront (messages/<lingua>/hero.json), così passare al CMS non cambia nulla
 * per il cliente. Poi si modifica dal pannello.
 */
export const HERO_TEXT: Record<Locale, { eyebrow: string; title: string; subtitle: string; cta: string; alt: string }> = {
  it: { eyebrow: "Leggero in ogni passo", title: "I più venduti da portare ovunque", subtitle: "Scopri la nostra selezione più ampia di elettronica", cta: "Acquista ora", alt: "Sfondo" },
  en: { eyebrow: "Be light on your feet", title: "Portable bestsellers", subtitle: "See our widest selection of electronics", cta: "Shop now", alt: "Background" },
  de: { eyebrow: "Leichtfüßig unterwegs", title: "Bestseller für unterwegs", subtitle: "Entdecken Sie unsere größte Auswahl an Elektronik", cta: "Jetzt kaufen", alt: "Hintergrund" },
  fr: { eyebrow: "Légèreté à chaque pas", title: "Les best-sellers à emporter", subtitle: "Découvrez notre plus large sélection d'électronique", cta: "Acheter", alt: "Arrière-plan" },
  es: { eyebrow: "Ligero a cada paso", title: "Los más vendidos para llevar", subtitle: "Descubre nuestra mayor selección de electrónica", cta: "Comprar ahora", alt: "Fondo" },
}

export const USP_TEXT: Record<Locale, [string, string, string, string]> = {
  it: ["Spedizione in tutta Europa", "Reso entro 14 giorni", "Pagamenti sicuri", "Assistenza clienti"],
  en: ["Shipping across Europe", "14-day returns", "Secure payments", "Customer support"],
  de: ["Versand in ganz Europa", "14 Tage Rückgaberecht", "Sichere Zahlung", "Kundenservice"],
  fr: ["Livraison dans toute l'Europe", "Retour sous 14 jours", "Paiement sécurisé", "Service client"],
  es: ["Envío a toda Europa", "Devolución en 14 días", "Pago seguro", "Atención al cliente"],
}

export const PAGE_TITLE: Record<Locale, string> = { it: "Home", en: "Home", de: "Startseite", fr: "Accueil", es: "Inicio" }
