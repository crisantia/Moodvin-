import { Modules } from "@medusajs/framework/utils";
import {
  buildInventoryItemsInput,
  buildVariantInventoryLinks,
  selectUntrackedVariants,
  VariantInventorySnapshot,
} from "../inventory-tracking";

const variant = (
  overrides: Partial<VariantInventorySnapshot> = {}
): VariantInventorySnapshot => ({
  id: "variant_1",
  sku: "ZAINO-NERO",
  title: "Nero",
  product: { title: "Zaino Viaggio" },
  inventory_items: [],
  ...overrides,
});

const options = { stock_location_id: "sloc_1", stocked_quantity: 100 };

describe("selectUntrackedVariants", () => {
  it("tiene solo le varianti senza inventory item", () => {
    const tracked = variant({
      id: "variant_tracked",
      inventory_items: [{ inventory_item_id: "iitem_1" }],
    });
    const untracked = variant({ id: "variant_untracked" });
    const withoutRelation = variant({ id: "variant_null", inventory_items: null });

    expect(
      selectUntrackedVariants([tracked, untracked, withoutRelation]).map((v) => v.id)
    ).toEqual(["variant_untracked", "variant_null"]);
  });
});

describe("buildInventoryItemsInput", () => {
  it("crea un item per variante con titolo leggibile e livello di stock", () => {
    expect(buildInventoryItemsInput([variant()], options)).toEqual([
      {
        sku: "ZAINO-NERO",
        title: "Zaino Viaggio / Nero",
        requires_shipping: true,
        location_levels: [{ location_id: "sloc_1", stocked_quantity: 100 }],
      },
    ]);
  });

  it("usa l'id della variante se mancano i titoli", () => {
    const [item] = buildInventoryItemsInput(
      [variant({ title: null, product: null })],
      options
    );
    expect(item.title).toBe("variant_1");
  });

  it.each([-1, 1.5, Number.NaN])("rifiuta una quantità non valida (%p)", (qty) => {
    expect(() =>
      buildInventoryItemsInput([variant()], { ...options, stocked_quantity: qty })
    ).toThrow("stocked_quantity");
  });
});

describe("buildVariantInventoryLinks", () => {
  it("abbina per SKU anche se l'ordine degli item è diverso", () => {
    const variants = [
      variant({ id: "v_black", sku: "ZAINO-NERO" }),
      variant({ id: "v_blue", sku: "ZAINO-BLU" }),
    ];
    const items = [
      { id: "iitem_blue", sku: "ZAINO-BLU" },
      { id: "iitem_black", sku: "ZAINO-NERO" },
    ];

    expect(buildVariantInventoryLinks(variants, items)).toEqual([
      {
        [Modules.PRODUCT]: { variant_id: "v_black" },
        [Modules.INVENTORY]: { inventory_item_id: "iitem_black" },
        data: { required_quantity: 1 },
      },
      {
        [Modules.PRODUCT]: { variant_id: "v_blue" },
        [Modules.INVENTORY]: { inventory_item_id: "iitem_blue" },
        data: { required_quantity: 1 },
      },
    ]);
  });

  it("senza SKU abbina per posizione", () => {
    const links = buildVariantInventoryLinks(
      [variant({ id: "v_1", sku: null })],
      [{ id: "iitem_1", sku: null }]
    );
    expect(links[0][Modules.INVENTORY].inventory_item_id).toBe("iitem_1");
  });

  it("fallisce se il numero di item non corrisponde", () => {
    expect(() => buildVariantInventoryLinks([variant()], [])).toThrow(
      "diverso dal numero di varianti"
    );
  });
});
