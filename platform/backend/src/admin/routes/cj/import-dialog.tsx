import { Button, Drawer, Label, Select, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import {
  CjCatalogItem,
  CjImportResult,
  useCjImportProduct,
  useStoreCategoryOptions,
  useStoreCollectionOptions,
} from "./hooks"

const AUTO = "__auto__"
const NONE = "__none__"

const productLink = (id: string) => `/app/products/${id}`

/** Messaggio dopo l'importazione: dove è finito il prodotto e cosa fare dopo. */
const describeResult = (result: CjImportResult): string => {
  if (!result.created) {
    return result.updated
      ? "Era già importato: categoria e collezione aggiornate."
      : "Era già importato: nessuna modifica. Puoi scegliere una categoria per spostarlo."
  }
  const where = result.categories.length
    ? `Categoria: ${result.categories.map((c) => c.name).join(", ")}${result.category_auto ? " (scelta automatica)" : ""}.`
    : `Nessuna categoria adatta${result.cj_category ? ` a "${result.cj_category}"` : ""}: assegnala dal prodotto.`
  return `${where} Controlla prezzi e testi prima di pubblicarlo.`
}

/**
 * Importazione di un prodotto CJ con scelta di categoria, collezione e stato.
 * "Automatica" lascia al server la categoria più simile a quella di CJ.
 */
export const ImportDialog = ({ item, onClose }: { item: CjCatalogItem | null; onClose: () => void }) => {
  const open = !!item
  const categories = useStoreCategoryOptions(open)
  const collections = useStoreCollectionOptions(open)
  const importProduct = useCjImportProduct()
  const [category, setCategory] = useState(AUTO)
  const [collection, setCollection] = useState(NONE)
  const [status, setStatus] = useState<"draft" | "published">("draft")

  const close = () => {
    setCategory(AUTO)
    setCollection(NONE)
    setStatus("draft")
    onClose()
  }

  const submit = () => {
    if (!item) return
    importProduct.mutate(
      {
        pid: item.id,
        status,
        auto_category: category === AUTO,
        category_ids: category !== AUTO && category !== NONE ? [category] : undefined,
        collection_id: collection !== NONE ? collection : undefined,
      },
      {
        onSuccess: (result) => {
          toast.success(result.created ? "Prodotto importato" : "Prodotto già importato", {
            description: describeResult(result),
            action: {
              label: "Apri",
              altText: "Apri il prodotto",
              onClick: () => window.location.assign(productLink(result.product_id)),
            },
          })
          close()
        },
        onError: (err) => toast.error("Importazione non riuscita", { description: err.message }),
      }
    )
  }

  return (
    <Drawer open={open} onOpenChange={(value) => !value && close()}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>Importa da CJ</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-5 overflow-y-auto">
          {item && (
            <div className="flex gap-3">
              {item.image && <img src={item.image} alt="" className="size-16 shrink-0 rounded-md bg-ui-bg-subtle object-contain" />}
              <Text size="small" className="line-clamp-3">
                {item.name}
              </Text>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="cj-import-category">Categoria</Label>
            <Select value={category} onValueChange={setCategory}>
              <Select.Trigger id="cj-import-category">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value={AUTO}>Automatica (dalla categoria CJ)</Select.Item>
                <Select.Item value={NONE}>Nessuna categoria</Select.Item>
                {(categories.data ?? []).map((c) => (
                  <Select.Item key={c.id} value={c.id}>
                    {c.label}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
            <Text size="xsmall" className="text-ui-fg-subtle">
              {categories.data && !categories.data.length
                ? "Non ci sono categorie: creale in Prodotti → Categorie (es. Animali › Ciotole)."
                : "Il prodotto compare nel menu e nella pagina della categoria."}
            </Text>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="cj-import-collection">Collezione</Label>
            <Select value={collection} onValueChange={setCollection}>
              <Select.Trigger id="cj-import-collection">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value={NONE}>Nessuna</Select.Item>
                {(collections.data ?? []).map((c) => (
                  <Select.Item key={c.id} value={c.id}>
                    {c.title}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
            <Text size="xsmall" className="text-ui-fg-subtle">
              Le collezioni compaiono in home (es. "Featured").
            </Text>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="cj-import-status">Stato</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as "draft" | "published")}>
              <Select.Trigger id="cj-import-status">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="draft">Bozza (consigliato: controlla prezzi e testi)</Select.Item>
                <Select.Item value="published">Pubblicato subito</Select.Item>
              </Select.Content>
            </Select>
          </div>
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close asChild>
            <Button variant="secondary" disabled={importProduct.isPending}>
              Annulla
            </Button>
          </Drawer.Close>
          <Button onClick={submit} isLoading={importProduct.isPending}>
            Importa
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
