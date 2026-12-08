import { revalidateUrls, STOREFRONT_REVALIDATE_EVENTS, tagsForEvent } from "../storefront-revalidate";

describe("tagsForEvent", () => {
  it("svuota le cache toccate dall'evento", () => {
    expect(tagsForEvent("product-category.created")).toEqual(["categories", "products"]);
    expect(tagsForEvent("product.updated")).toContain("categories");
    expect(tagsForEvent("product-collection.deleted")).toEqual(["collections", "products"]);
    expect(tagsForEvent("order.placed")).toEqual([]);
    expect(tagsForEvent("price-list.prices_added")).toContain("products");
  });
  it("copre creazione, modifica e cancellazione", () => {
    expect(STOREFRONT_REVALIDATE_EVENTS).toEqual(expect.arrayContaining(["product.created", "product-category.deleted", "region.updated", "price-list.prices_updated"]));
  });
});

describe("revalidateUrls", () => {
  it("accetta più URL e scarta quelli non validi", () => {
    expect(revalidateUrls(" http://storefront:8000/api/revalidate , ftp://x, ")).toEqual(["http://storefront:8000/api/revalidate"]);
    expect(revalidateUrls(undefined)).toEqual([]);
  });
});
