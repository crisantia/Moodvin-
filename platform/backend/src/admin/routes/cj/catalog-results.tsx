import { ArrowsPointingOut, GridLayout, ListBullet } from "@medusajs/icons"
import { Badge, Button, FocusModal, IconButton, Text, Tooltip, clx } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { countryFlag, countryName, deliveryEstimate } from "../../../utils/cj/warehouse-origin"
import { useCjOrigin, type CjCatalogItem, type CjOrigin } from "./hooks"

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
  <Badge size="2xsmall" color={value ? "green" : "grey"} className="shrink-0 whitespace-nowrap">
    {(value ?? 0).toLocaleString("it-IT")} pz
  </Badge>
)

const warehousesText = (origin: CjOrigin) =>
  origin.warehouses
    .map((w) => `${countryFlag(w.country_code)} ${countryName(w.country_code)} ${w.stock.toLocaleString("it-IT")}`)
    .join(" · ")

/**
 * "Da dove parte?" su richiesta: un clic = una chiamata CJ (10 punti). Se il prodotto
 * è già stato controllato (qui o nell'anteprima) il paese si vede subito.
 */
const ShipsFrom = ({ pid }: { pid: string }) => {
  const [asked, setAsked] = useState(false)
  const { data: origin, isFetching, isError } = useCjOrigin(pid, asked)

  if (origin === undefined && !isFetching && !isError) {
    return (
      <button
        type="button"
        onClick={() => setAsked(true)}
        className="self-start text-ui-fg-interactive txt-compact-xsmall hover:text-ui-fg-interactive-hover"
        title="Chiede a CJ le giacenze per magazzino (10 punti di quota)"
      >
        Da dove parte?
      </button>
    )
  }
  if (isFetching && origin === undefined) {
    return (
      <Text size="xsmall" className="text-ui-fg-muted" aria-live="polite">
        Parte da …
      </Text>
    )
  }
  if (isError || !origin?.ships_from) {
    return (
      <Text size="xsmall" className="text-ui-fg-muted">
        {isError || origin === null ? "Parte da: non disponibile" : "Nessun magazzino con merce"}
      </Text>
    )
  }
  const code = origin.ships_from
  const label = (
    <Text size="xsmall" className="truncate text-ui-fg-subtle">
      Parte da{" "}
      <span className="font-medium text-ui-fg-base">
        {countryFlag(code)} {countryName(code)}
      </span>
      {origin.warehouses.length > 1 ? ` +${origin.warehouses.length - 1}` : ""}
    </Text>
  )
  return origin.warehouses.length > 1 ? (
    <Tooltip content={`Magazzini: ${warehousesText(origin)} · consegna ${deliveryEstimate(code)}`}>{label}</Tooltip>
  ) : (
    label
  )
}

/** Anteprima: tutti i magazzini con la giacenza e la consegna indicativa verso l'Italia. */
const OriginDetails = ({ pid }: { pid: string }) => {
  // Nell'anteprima il prodotto interessa già: si chiede subito (o si legge dalla memoria).
  const { data: origin, isError } = useCjOrigin(pid, true)
  if (isError) return <Text size="small" className="text-ui-fg-muted">Magazzini: non disponibili</Text>
  if (origin === undefined) return <Text size="small" className="text-ui-fg-muted">Magazzini: caricamento…</Text>
  if (!origin?.ships_from) {
    return (
      <Text size="small" className="text-ui-fg-muted">
        {origin === null ? "Magazzini: non disponibili" : "Nessun magazzino con merce"}
      </Text>
    )
  }
  return (
    <div className="flex flex-col gap-1">
      <Text size="small">
        Parte da{" "}
        <span className="font-medium">
          {countryFlag(origin.ships_from)} {countryName(origin.ships_from)}
        </span>{" "}
        · consegna indicativa {deliveryEstimate(origin.ships_from)}
      </Text>
      <Text size="xsmall" className="text-ui-fg-subtle">
        Magazzini: {warehousesText(origin)}
      </Text>
    </div>
  )
}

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
              <ShipsFrom pid={item.id} />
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
                <ShipsFrom pid={item.id} />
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
                <OriginDetails pid={zoomed.id} />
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
