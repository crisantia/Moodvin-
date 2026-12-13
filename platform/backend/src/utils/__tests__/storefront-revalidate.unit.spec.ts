import { revalidateUrls, STOREFRONT_REVALIDATE_EVENTS, tagsForEvent } from "../storefront-revalidate";

describe("tagsForEvent", () => {
  it("svuota le cache toccate dall'evento", () => {
    expect(tagsForEvent("product-category.created")).toEqual(["categories", "products"]);
    expect(tagsForEvent("product.updated")).toContain("categories");
    expect(tagsForEvent("product-collection.deleted")).toEqual(["collections", "products"]);
    expect(tagsForEvent("order.placed")).toEqual([]);
    expect(tagsForEvent("price-list.prices_added")).toContain("products");
    expect(tagsForEvent("promotion.rules_updated")).toEqual(["products"]);
    expect(tagsForEvent("campaign.updated")).toEqual(["products"]);
    expect(tagsForEvent("store-settings.updated")).toEqual(["store-settings"]);
  });
  it("impostazioni negozio: solo l'evento di salvataggio", () => {
    expect(STOREFRONT_REVALIDATE_EVENTS).toContain("store-settings.updated");
    expect(STOREFRONT_REVALIDATE_EVENTS).not.toContain("store-settings.created");
    expect(STOREFRONT_REVALIDATE_EVENTS).toEqual(
      expect.arrayContaining(["promotion.created", "promotion.rules_updated", "campaign.deleted", "campaign.promotions_updated"])
    );
  });
  it("impostazioni Stripe: svuota solo la configurazione pagamenti, al salvataggio", () => {
    expect(tagsForEvent("stripe-settings.updated")).toEqual(["payment-config"]);
    expect(STOREFRONT_REVALIDATE_EVENTS).toContain("stripe-settings.updated");
    expect(STOREFRONT_REVALIDATE_EVENTS).not.toContain("stripe-settings.created");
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
