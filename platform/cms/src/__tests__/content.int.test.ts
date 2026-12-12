import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import type { Payload } from "payload"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

/**
 * Regole dei contenuti con Payload vero (schema payload_test):
 * bozze mai pubbliche, un solo contenuto per chiave e negozi, validazioni,
 * avviso allo storefront alla pubblicazione.
 */

let payload: Payload
let server: Server
const received: { secret?: string; body: unknown }[] = []

const usp = (text: string) => ({ blockType: "uspBar" as const, items: [{ icon: "truck" as const, text }] })

beforeAll(async () => {
  // Finto storefront che registra gli avvisi di revalidate.
  server = createServer((req, res) => {
    let body = ""
    req.on("data", (c) => (body += c))
    req.on("end", () => {
      received.push({ secret: req.headers["x-revalidate-secret"] as string, body: JSON.parse(body || "null") })
      res.writeHead(200, { "content-type": "application/json" }).end("{}")
    })
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  process.env.STOREFRONT_REVALIDATE_URLS = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/revalidate`

  // Schema di test ricreato da zero: niente domande di Payload su dati da migrare.
  const { default: pg } = await import("pg")
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  await client.query("DROP SCHEMA IF EXISTS payload_test CASCADE")
  await client.end()

  const { getPayload } = await import("payload")
  const { default: config } = await import("../payload.config")
  payload = await getPayload({ config })
})

afterAll(async () => {
  await new Promise((resolve) => server?.close(resolve))
})

beforeEach(async () => {
  for (const collection of ["pages", "category-content"] as const) {
    await payload.delete({ collection, where: { id: { exists: true } }, context: { disableRevalidate: true } })
  }
  received.length = 0
})

/** Lettura come lo storefront: senza utente, con i permessi pubblici. */
const publicFind = (slug: string) =>
  payload.find({ collection: "pages", where: { slug: { equals: slug } }, overrideAccess: false, depth: 0 })

describe("bozze e pubblicazione", () => {
  it("una bozza mai pubblicata non è visibile al pubblico", async () => {
    await payload.create({ collection: "pages", data: { title: "Bozza", slug: "bozza", stores: ["b2c"], layout: [usp("x")], _status: "draft" } })
    expect((await publicFind("bozza")).totalDocs).toBe(0)
    // il redattore la vede
    expect((await payload.find({ collection: "pages", where: { slug: { equals: "bozza" } }, draft: true })).totalDocs).toBe(1)
  })

  it("modificare in bozza una pagina pubblicata non cambia ciò che vede il pubblico", async () => {
    const page = await payload.create({
      collection: "pages",
      data: { title: "Home", slug: "home", stores: ["b2c", "b2b"], layout: [usp("Pubblicato")], _status: "published" },
    })
    await payload.update({ collection: "pages", id: page.id, data: { layout: [usp("Solo bozza")], _status: "draft" }, draft: true })
    const pub = await publicFind("home")
    expect(pub.totalDocs).toBe(1)
    const block = pub.docs[0].layout?.[0]
    expect(block?.blockType === "uspBar" && block.items[0].text).toBe("Pubblicato")
  })

  it("si traduce un po' alla volta: le lingue mancanti usano l'italiano", async () => {
    const page = await payload.create({
      collection: "pages",
      locale: "it",
      data: { title: "Home", slug: "home", stores: ["b2c"], layout: [usp("Spedizione")], _status: "published" },
    })
    const blockId = page.layout?.[0]?.id
    const itemId = page.layout?.[0]?.blockType === "uspBar" ? page.layout[0].items[0].id : undefined
    // tedesco tradotto e pubblicato, francese no
    await payload.update({
      collection: "pages",
      id: page.id,
      locale: "de",
      data: { layout: [{ id: blockId, blockType: "uspBar", items: [{ id: itemId, icon: "truck", text: "Versand" }] }], _status: "published" },
    })
    const text = async (locale: "de" | "fr") => {
      const doc = await payload.findByID({ collection: "pages", id: page.id, locale, fallbackLocale: "it", overrideAccess: false })
      const block = doc.layout?.[0]
      return block?.blockType === "uspBar" ? block.items[0].text : undefined
    }
    expect(await text("de")).toBe("Versand")
    expect(await text("fr")).toBe("Spedizione")
  })

  it("in italiano i testi obbligatori restano obbligatori", async () => {
    await expect(
      payload.create({ collection: "pages", locale: "it", data: { title: "X", slug: "x", stores: ["b2c"], layout: [usp("")] } })
    ).rejects.toThrow(/Testo/)
  })
})

describe("ambito per negozio (più specifico vince)", () => {
  it("vieta due contenuti con stessa chiave e stessi negozi", async () => {
    await payload.create({ collection: "pages", data: { title: "A", slug: "home", stores: ["b2c", "b2b"], layout: [], _status: "published" } })
    await expect(
      payload.create({ collection: "pages", data: { title: "B", slug: "home", stores: ["b2b", "b2c"], layout: [], _status: "published" } })
    ).rejects.toThrow()
  })

  it("permette una home solo B2B accanto a quella per tutti", async () => {
    await payload.create({ collection: "pages", data: { title: "Tutti", slug: "home", stores: ["b2c", "b2b"], layout: [], _status: "published" } })
    const b2b = await payload.create({ collection: "pages", data: { title: "B2B", slug: "home", stores: ["b2b"], layout: [], _status: "published" } })
    expect(b2b.id).toBeTruthy()
    // e si può modificare senza scontrarsi con sé stessa
    await expect(payload.update({ collection: "pages", id: b2b.id, data: { title: "B2B 2" } })).resolves.toBeTruthy()
  })

  it("contenuto di categoria: stessa regola", async () => {
    await payload.create({ collection: "category-content", data: { categoryHandle: "cani", stores: ["b2c"], _status: "published" } })
    await expect(
      payload.create({ collection: "category-content", data: { categoryHandle: "cani", stores: ["b2c"], _status: "published" } })
    ).rejects.toThrow()
    await expect(
      payload.create({ collection: "category-content", data: { categoryHandle: "cani", stores: ["b2b"], _status: "published" } })
    ).resolves.toBeTruthy()
  })
})

describe("validazioni", () => {
  it("rifiuta link pericolosi o non validi", async () => {
    await expect(
      payload.create({
        collection: "pages",
        data: {
          title: "X",
          slug: "x",
          stores: ["b2c"],
          layout: [{ blockType: "bannerRow", banners: [{ image: 1, href: "javascript:alert(1)" }] }],
          _status: "published",
        },
      })
    ).rejects.toThrow()
  })

  it("rifiuta slug e handle con formato sbagliato", async () => {
    await expect(payload.create({ collection: "pages", data: { title: "X", slug: "Chi Siamo", stores: ["b2c"] } })).rejects.toThrow()
    await expect(
      payload.create({ collection: "category-content", data: { categoryHandle: "Cani E Gatti", stores: ["b2c"] } })
    ).rejects.toThrow()
  })

  it("rifiuta una finestra di visibilità con fine prima dell'inizio", async () => {
    await expect(
      payload.create({
        collection: "pages",
        data: {
          title: "Saldi",
          slug: "saldi",
          stores: ["b2c"],
          layout: [{ ...usp("Saldi"), visibleFrom: "2026-12-10T00:00:00.000Z", visibleUntil: "2026-12-01T00:00:00.000Z" }],
        },
      })
    ).rejects.toThrow()
  })
})

describe("avviso allo storefront", () => {
  it("pubblicare avvisa lo storefront con l'etichetta cms e il segreto", async () => {
    await payload.create({ collection: "pages", data: { title: "Home", slug: "home", stores: ["b2c"], layout: [], _status: "published" } })
    expect(received).toEqual([{ secret: "test-revalidate", body: { tags: ["cms"] } }])
  })

  it("salvare una bozza mai pubblicata non avvisa", async () => {
    await payload.create({ collection: "pages", data: { title: "Bozza", slug: "bozza", stores: ["b2c"], layout: [], _status: "draft" } })
    expect(received).toEqual([])
  })
})

describe("utenti", () => {
  it("il primo utente è sempre amministratore, i successivi redattori", async () => {
    await payload.delete({ collection: "users", where: { id: { exists: true } } })
    const first = await payload.create({ collection: "users", data: { email: "primo@test.it", password: "Password-lunga-1", role: "editor" } })
    expect(first.role).toBe("admin")
    const second = await payload.create({ collection: "users", data: { email: "secondo@test.it", password: "Password-lunga-2", role: "editor" } })
    expect(second.role).toBe("editor")
  })
})
