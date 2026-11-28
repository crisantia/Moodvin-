import { Modules } from "@medusajs/framework/utils";

/**
 * Funzioni pure usate dal workflow `track-variant-inventory`.
 * Nessun accesso a database o container: si testano in isolamento
 * e restano riusabili fuori da Medusa (vedi docs/10-architettura.md).
 */

export type VariantInventorySnapshot = {
  id: string;
  sku: string | null;
  title: string | null;
  product?: { title: string | null } | null;
  inventory_items?: { inventory_item_id: string }[] | null;
};

export type InventoryTrackingOptions = {
  stock_location_id: string;
  stocked_quantity: number;
};

export type CreatedInventoryItem = { id: string; sku?: string | null };

/** Varianti che non hanno ancora un inventory item collegato. */
export const selectUntrackedVariants = (
  variants: VariantInventorySnapshot[]
): VariantInventorySnapshot[] =>
  variants.filter((variant) => !variant.inventory_items?.length);

const buildItemTitle = (variant: VariantInventorySnapshot): string =>
  [variant.product?.title, variant.title].filter(Boolean).join(" / ") ||
  variant.id;

/** Input per `createInventoryItemsWorkflow`: un item per variante, con il livello di stock nel magazzino. */
export const buildInventoryItemsInput = (
  variants: VariantInventorySnapshot[],
  options: InventoryTrackingOptions
) => {
  if (!Number.isInteger(options.stocked_quantity) || options.stocked_quantity < 0) {
    throw new Error(
      `stocked_quantity deve essere un intero >= 0, ricevuto ${options.stocked_quantity}`
    );
  }

  return variants.map((variant) => ({
    sku: variant.sku,
    title: buildItemTitle(variant),
    requires_shipping: true,
    location_levels: [
      {
        location_id: options.stock_location_id,
        stocked_quantity: options.stocked_quantity,
      },
    ],
  }));
};

/**
 * Link variante ↔ inventory item. L'abbinamento avviene per SKU, che è la nostra
 * chiave di business; se una variante non ha SKU si usa l'ordine di creazione,
 * che `createInventoryItemsStep` preserva.
 */
export const buildVariantInventoryLinks = (
  variants: VariantInventorySnapshot[],
  items: CreatedInventoryItem[]
) => {
  if (variants.length !== items.length) {
    throw new Error(
      `Numero di inventory item (${items.length}) diverso dal numero di varianti (${variants.length})`
    );
  }

  const itemsBySku = new Map(
    items.filter((item) => item.sku).map((item) => [item.sku as string, item])
  );

  return variants.map((variant, index) => {
    const item = (variant.sku && itemsBySku.get(variant.sku)) || items[index];

    return {
      [Modules.PRODUCT]: { variant_id: variant.id },
      [Modules.INVENTORY]: { inventory_item_id: item.id },
      data: { required_quantity: 1 },
    };
  });
};
