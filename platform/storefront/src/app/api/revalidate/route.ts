import { globalCatalogTag, parseRevalidateTags } from "@/lib/cache/catalog-tags"
import { timingSafeEqual } from "node:crypto"
import { revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"

/**
 * POST /api/revalidate — il backend avvisa che il catalogo è cambiato
 * (prodotti, categorie, collezioni, region) e il negozio svuota quella cache.
 * Protetto dall'header x-revalidate-secret = REVALIDATE_SECRET.
 * Corpo: { "tags": ["categories", "products"] }
 */
const sameSecret = (received: string | null, expected: string) => {
  if (!received) return false
  const a = Buffer.from(received)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET
  if (!secret || secret === "supersecret") {
    return NextResponse.json({ message: "REVALIDATE_SECRET non configurato" }, { status: 503 })
  }
  if (!sameSecret(request.headers.get("x-revalidate-secret"), secret)) {
    return NextResponse.json({ message: "Non autorizzato" }, { status: 401 })
  }

  const tags = parseRevalidateTags(await request.json().catch(() => null))
  if (!tags.length) {
    return NextResponse.json({ message: "Nessuna etichetta valida" }, { status: 400 })
  }

  for (const tag of tags) {
    revalidateTag(globalCatalogTag(tag), { expire: 0 })
  }
  return NextResponse.json({ revalidated: tags })
}
