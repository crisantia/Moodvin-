/**
 * Pulizia dell'HTML dei testi del CMS (generato dall'editor Lexical di Payload).
 * I redattori sono fidati, ma il negozio non esegue mai script da un contenuto:
 * via tag pericolosi, attributi on*, style e link javascript:/data:.
 * Volutamente semplice: l'HTML in ingresso è quello prevedibile di Lexical.
 */
const DANGEROUS_TAGS = ["script", "style", "iframe", "object", "embed", "form", "input", "button", "textarea", "select", "link", "meta", "base", "svg", "math"]

export const sanitizeCmsHtml = (html: string): string => {
  let out = html
  for (const tag of DANGEROUS_TAGS) {
    out = out
      .replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, "gi"), "")
      .replace(new RegExp(`<\\/?${tag}\\b[^>]*>`, "gi"), "")
  }
  return out
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\sstyle\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(href|src|xlink:href)\s*=\s*("|')\s*(javascript|data|vbscript):[^"']*\2/gi, "")
    .replace(/\s(href|src)\s*=\s*(javascript|data|vbscript):[^\s>]*/gi, "")
}
