import type { CjProductData } from "../../modules/cj-dropshipping/lib/types";
import { DEFAULT_PRICING_RULE } from "../cj/pricing";
import { deriveOptions, mapCjProduct, plainDescription, slugify, stockIn } from "../cj/product-mapper";

const product: CjProductData = {
  pid: "2408120912345ABCDEF",
  productNameEn: "Dog Harness Reflective  ",
  productSku: "CJCW123",
  bigImage: "https://img.cj.com/a.jpg",
  productImageSet: ["https://img.cj.com/a.jpg", "https://img.cj.com/b.jpg", "not-a-url"],
  productWeight: "250",
  productKeyEn: "Color-Size",
  description: "<p>Soft &amp; safe</p><script>x()</script><br>Reflective",
  variants: [
    { vid: "v1", pid: "p", variantKey: "Black-S", variantSku: "CJCW123-BK-S", variantSellPrice: "4.5", variantWeight: 240, inventories: [{ countryCode: "CN", totalInventory: 120 }, { countryCode: "DE", totalInventory: 7 }] },
    { vid: "v2", pid: "p", variantKey: "Black-M", variantSku: "CJCW123-BK-M", variantSellPrice: 5, variantImage: "https://img.cj.com/c.jpg", inventories: [] },
  ],
};

const options = {
  pricing: DEFAULT_PRICING_RULE,
  shippingProfileId: "sp_1",
  salesChannelIds: ["sc_b2c", "sc_b2b"],
  status: "draft" as const,
  fromCountryCode: "CN",
};

describe("mapCjProduct", () => {
  const mapped = mapCjProduct(product, options);

  it("crea titolo, handle univoco, immagini valide e senza doppioni", () => {
    expect(mapped.product.title).toBe("Dog Harness Reflective");
    expect(mapped.product.handle).toBe("dog-harness-reflective-abcdef");
    expect(mapped.product.images.map((i) => i.url)).toEqual([
      "https://img.cj.com/a.jpg",
      "https://img.cj.com/b.jpg",
      "https://img.cj.com/c.jpg",
    ]);
    expect(mapped.product.thumbnail).toBe("https://img.cj.com/a.jpg");
  });

  it("deriva le opzioni da productKeyEn e variantKey", () => {
    expect(mapped.product.options).toEqual([
      { title: "Color", values: ["Black"] },
      { title: "Size", values: ["S", "M"] },
    ]);
    expect(mapped.product.variants[1].options).toEqual({ Color: "Black", Size: "M" });
    expect(mapped.product.variants[0].title).toBe("Black / S");
  });

  it("calcola prezzi EUR, giacenza del paese di partenza e collega il vid", () => {
    expect(mapped.product.variants[0].prices[0].currency_code).toBe("eur");
    expect(mapped.product.variants[0].prices[0].amount).toBeGreaterThan(4.5);
    expect(mapped.variants.map((v) => [v.cj_vid, v.stock, v.cost_usd])).toEqual([
      ["v1", 120, 4.5],
      ["v2", 0, 5],
    ]);
    expect(mapped.product.variants[0].metadata).toEqual({ cj_vid: "v1" });
    expect(mapped.product.sales_channels).toEqual([{ id: "sc_b2c" }, { id: "sc_b2b" }]);
    expect(mapped.product.metadata).toEqual({ source: "cjdropshipping", cj_pid: product.pid });
  });

  it("rifiuta prodotti senza varianti o prezzi", () => {
    expect(() => mapCjProduct({ ...product, variants: [] }, options)).toThrow(/senza varianti/);
    expect(() =>
      mapCjProduct({ ...product, variants: [{ ...product.variants[0], variantSellPrice: "n/a" }] }, options)
    ).toThrow(/senza prezzo/);
  });
});

describe("deriveOptions", () => {
  it("ripiega su un'opzione unica quando le chiavi non tornano, senza doppioni", () => {
    const result = deriveOptions({
      productKeyEn: "Color-Size",
      variants: [
        { vid: "a", pid: "p", variantKey: "Red", variantSellPrice: 1 },
        { vid: "b", pid: "p", variantKey: "Red", variantSellPrice: 1 },
      ],
    });
    expect(result.options).toEqual([{ title: "Variante", values: ["Red", "Red (2)"] }]);
  });
});

describe("helper", () => {
  it("pulisce la descrizione HTML", () => {
    expect(plainDescription(product.description)).toBe("Soft & safe\nReflective");
  });
  it("crea slug leggibili", () => {
    expect(slugify("Ciotola Antiscivolo – Acciaio Inox!")).toBe("ciotola-antiscivolo-acciaio-inox");
  });
  it("legge la giacenza per paese senza distinzione di maiuscole", () => {
    expect(stockIn(product.variants[0], "de")).toBe(7);
  });
});
