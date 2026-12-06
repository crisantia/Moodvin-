import { Text, clx } from "@medusajs/ui"

/** Prezzo nella scheda prodotto: importi già formattati nella lingua del cliente. */
export default function PreviewPrice({ price, original }: { price: string; original?: string }) {
  return (
    <>
      {original && (
        <Text className="line-through text-ui-fg-muted" data-testid="original-price">
          {original}
        </Text>
      )}
      <Text
        className={clx("text-neutral-950 font-medium text-lg", { "text-ui-fg-interactive": !!original })}
        data-testid="price"
      >
        {price}
      </Text>
    </>
  )
}
