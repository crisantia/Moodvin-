import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Text, Toaster } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import { useBundles } from "../hooks/api/bundles"
import { BundleDrawer } from "../routes/bundles/components/bundle-drawer"

/** Pagina prodotto: bundle "Spesso comprati insieme" che contengono il prodotto. */
const ProductBundlesWidget = ({ data: product }: DetailWidgetProps<HttpTypes.AdminProduct>) => {
  const { data } = useBundles({ product_id: product.id, limit: 20 })
  const [open, setOpen] = useState(false)
  const bundles = data?.bundles ?? []

  return (
    <Container className="flex flex-col gap-y-3 px-4 py-4 sm:px-6">
      <div className="flex items-center justify-between gap-x-2">
        <Heading level="h2">Bundle</Heading>
        <Button size="small" variant="secondary" onClick={() => setOpen(true)}>
          Nuovo
        </Button>
      </div>
      {!bundles.length && (
        <Text size="small" className="text-ui-fg-subtle">
          Il prodotto non è in nessun bundle.
        </Text>
      )}
      <div className="flex flex-col divide-y divide-ui-border-base">
        {bundles.map((b) => {
          const main = b.items.find((i) => i.product_id === product.id)?.is_main
          return (
            <Link key={b.id} to={`/bundles?id=${b.id}`} className="flex items-center justify-between gap-x-2 py-2 hover:underline">
              <Text size="small" className="min-w-0 truncate">
                {b.title}
              </Text>
              <div className="flex shrink-0 gap-1">
                {main && <Badge size="2xsmall" color="blue">Principale</Badge>}
                <Badge size="2xsmall" color={b.status === "active" ? "green" : "grey"}>
                  {b.discount_type === "percentage" ? `-${b.discount_value}%` : `-${b.discount_value} €`}
                </Badge>
              </div>
            </Link>
          )
        })}
      </div>
      <BundleDrawer
        open={open}
        onOpenChange={setOpen}
        initialMain={{
          id: product.id,
          title: product.title,
          thumbnail: product.thumbnail ?? null,
          variants: (product.variants ?? []).map((v) => ({ id: v.id, title: v.title ?? null, sku: v.sku ?? null })),
        }}
      />
      <Toaster />
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.side.after",
})

export default ProductBundlesWidget
