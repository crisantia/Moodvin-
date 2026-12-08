import { ArrowsPointingOut, GridLayout, ListBullet } from "@medusajs/icons"
import { Badge, Button, FocusModal, IconButton, Text, clx } from "@medusajs/ui"
import { useEffect, useState } from "react"
import type { CjCatalogItem } from "./hooks"

export type CatalogView = "grid" | "list"

const VIEW_KEY = "cj-catalog-view"

const usd = (value: number | null) =>
  value == null ? "—" : new Intl.NumberFormat("it-IT", { style: "currency", currency: "USD" }).format(value)

/** Vista scelta (griglia o elenco), ricordata nel browser. */
export const useCatalogView = (): [CatalogView, (v: CatalogView) => void] => {
  const [view, setView] = useState<CatalogView>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid"
    } catch {
      return "grid"
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view)
    } catch {
      /* archiviazione non disponibile: si usa la vista predefinita */
    }
  }, [view])
  return [view, setView]
}

export const ViewToggle = ({ view, onChange }: { view: CatalogView; onChange: (v: CatalogView) => void }) => (
  <div className="flex gap-1" role="group" aria-label="Vista del catalogo">
    <IconButton
      size="small"
      variant={view === "grid" ? "primary" : "transparent"}
      aria-pressed={view === "grid"}
      aria-label="Griglia"
      onClick={() => onChange("grid")}
    >
      <GridLayout />
    </IconButton>
    <IconButton
      size="small"
      variant={view === "list" ? "primary" : "transparent"}
      aria-pressed={view === "list"}
      aria-label="Elenco"
      onClick={() => onChange("list")}
    >
      <ListBullet />
    </IconButton>
  </div>
)

/** Miniatura cliccabile: apre l'anteprima ingrandita. */
const Thumb = ({ item, className, onZoom }: { item: CjCatalogItem; className: string; onZoom: () => void }) => (
  <button
    type="button"
    onClick={onZoom}
    className={clx(
      "group relative shrink-0 overflow-hidden rounded-md bg-ui-bg-subtle outline-none focus-visible:shadow-borders-focus",
      className
    )}
    aria-label={`Ingrandisci: ${item.name}`}
  >
    {item.image ? (
      <img src={item.image} alt="" loading="lazy" className="h-full w-full object-contain" />
    ) : (
      <span className="flex h-full items-center justify-center text-ui-fg-muted">—</span>
    )}
    <span className="absolute right-1 top-1 rounded bg-ui-bg-base/80 p-0.5 text-ui-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
      <ArrowsPointingOut />
    </span>
  </button>
)

const Stock = ({ value }: { value: number | null }) => (
  <Badge size="2xsmall" color={value ? "green" : "grey"}>
    {(value ?? 0).toLocaleString("it-IT")} pz
  </Badge>
)

/**
 * Risultati del catalogo CJ in griglia (schede piccole, da 2 a 6 per riga) o in
 * elenco compatto. Clic sull'immagine: anteprima grande con "Importa".
 */
export const CatalogResults = ({
  items,
  view,
  onImport,
}: {
  items: CjCatalogItem[]
  view: CatalogView
  onImport: (item: CjCatalogItem) => void
}) => {
  const [zoomed, setZoomed] = useState<CjCatalogItem | null>(null)

  return (
    <>
      {view === "grid" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col gap-2 rounded-lg border border-ui-border-base p-2">
              <Thumb item={item} className="aspect-square w-full" onZoom={() => setZoomed(item)} />
              <Text size="xsmall" className="line-clamp-2 min-h-[2rem]" title={item.name}>
                {item.name}
              </Text>
              <div className="flex items-center justify-between gap-1">
                <Text size="small" weight="plus">
                  {usd(item.price_usd)}
                </Text>
                <Stock value={item.stock} />
              </div>
              <Button size="small" className="mt-auto w-full" onClick={() => onImport(item)}>
                Importa
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-ui-border-base rounded-lg border border-ui-border-base">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 p-2">
              <Thumb item={item} className="size-14" onZoom={() => setZoomed(item)} />
              <div className="min-w-0 flex-1">
                <Text size="small" className="line-clamp-2" title={item.name}>
                  {item.name}
                </Text>
                <div className="mt-1 flex items-center gap-2">
                  <Text size="small" weight="plus">
                    {usd(item.price_usd)}
                  </Text>
                  <Stock value={item.stock} />
                </div>
              </div>
              <Button size="small" variant="secondary" onClick={() => onImport(item)}>
                Importa
              </Button>
            </li>
          ))}
        </ul>
      )}

      <FocusModal open={!!zoomed} onOpenChange={(open) => !open && setZoomed(null)}>
        <FocusModal.Content>
          <FocusModal.Header>
            <FocusModal.Title className="line-clamp-1">{zoomed?.name ?? "Anteprima"}</FocusModal.Title>
          </FocusModal.Header>
          <FocusModal.Body className="flex flex-col items-center gap-4 overflow-y-auto p-4">
            {zoomed?.image && (
              <img src={zoomed.image} alt={zoomed.name} className="max-h-[65vh] w-auto max-w-full rounded-lg object-contain" />
            )}
            {zoomed && (
              <div className="flex w-full max-w-2xl flex-col gap-3">
                <Text>{zoomed.name}</Text>
                <div className="flex items-center gap-3">
                  <Text weight="plus">Costo CJ {usd(zoomed.price_usd)}</Text>
                  <Stock value={zoomed.stock} />
                </div>
                <Button
                  className="w-full sm:w-auto"
                  onClick={() => {
                    const item = zoomed
                    setZoomed(null)
                    onImport(item)
                  }}
                >
                  Importa questo prodotto
                </Button>
              </div>
            )}
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>
    </>
  )
}
