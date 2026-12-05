import { CategoryRow, toCategoryDocument } from "../search/category-document";

const row = (overrides: Partial<CategoryRow> = {}): CategoryRow => ({
  id: "pcat_1",
  name: " Webcam ",
  handle: "webcam",
  description: "Videocamere per PC",
  is_active: true,
  is_internal: false,
  parent_category: { name: "Accessori" },
  products: [
    { id: "prod_1", status: "published" },
    { id: "prod_2", status: "draft" },
    { id: "prod_3", status: "published" },
  ],
  ...overrides,
});

describe("toCategoryDocument", () => {
  it("costruisce il documento e conta solo i prodotti pubblicati", () => {
    expect(toCategoryDocument(row())).toEqual({
      id: "pcat_1",
      name: "Webcam",
      description: "Videocamere per PC",
      handle: "webcam",
      parent_name: "Accessori",
      product_count: 2,
    });
  });

  it.each([
    ["non attiva", { is_active: false }],
    ["interna", { is_internal: true }],
    ["senza nome", { name: "  " }],
    ["senza handle", { handle: null }],
  ])("esclude una categoria %s", (_label, overrides) => {
    expect(toCategoryDocument(row(overrides))).toBeNull();
  });

  it("gestisce categorie senza padre e senza prodotti", () => {
    const doc = toCategoryDocument(row({ parent_category: null, products: null, description: "" }));
    expect(doc).toMatchObject({ parent_name: null, product_count: 0, description: null });
  });
});
