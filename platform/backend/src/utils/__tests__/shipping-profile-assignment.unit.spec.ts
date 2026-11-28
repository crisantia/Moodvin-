import { Modules } from "@medusajs/framework/utils";
import {
  buildProductShippingProfileLinks,
  selectProductsWithoutShippingProfile,
} from "../shipping-profile-assignment";

describe("selectProductsWithoutShippingProfile", () => {
  it("tiene solo i prodotti senza profilo", () => {
    const result = selectProductsWithoutShippingProfile([
      { id: "prod_with", shipping_profile: { id: "sp_1" } },
      { id: "prod_without", shipping_profile: null },
      { id: "prod_missing" },
    ]);

    expect(result.map((p) => p.id)).toEqual(["prod_without", "prod_missing"]);
  });
});

describe("buildProductShippingProfileLinks", () => {
  it("crea un link per prodotto verso il profilo indicato", () => {
    expect(buildProductShippingProfileLinks([{ id: "prod_1" }], "sp_1")).toEqual([
      {
        [Modules.PRODUCT]: { product_id: "prod_1" },
        [Modules.FULFILLMENT]: { shipping_profile_id: "sp_1" },
      },
    ]);
  });

  it("rifiuta un profilo vuoto", () => {
    expect(() => buildProductShippingProfileLinks([{ id: "prod_1" }], "")).toThrow(
      "shipping_profile_id"
    );
  });
});
