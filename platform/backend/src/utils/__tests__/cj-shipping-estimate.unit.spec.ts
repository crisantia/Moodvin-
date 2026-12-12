import { assignShipping, freightSamples, isShippingStale } from "../cj/shipping-estimate";

const variants = [
  { vid: "a", weight_g: 100 },
  { vid: "b", weight_g: 100 },
  { vid: "c", weight_g: 250 },
  { vid: "d", weight_g: 400 },
  { vid: "e", weight_g: null },
];

describe("freightSamples", () => {
  it("una variante per peso", () => {
    expect(freightSamples(variants)).toEqual(["e", "a", "c", "d"]);
  });
  it("con troppi pesi tiene gli estremi e alcuni intermedi", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ vid: `v${i}`, weight_g: (i + 1) * 50 }));
    const picked = freightSamples(many, 4);
    expect(picked).toHaveLength(4);
    expect(picked[0]).toBe("v0");
    expect(picked[picked.length - 1]).toBe("v19");
  });
});

describe("assignShipping", () => {
  it("usa la stima del peso uguale o superiore (prudente)", () => {
    const out = assignShipping(variants, { a: { usd: 5, logistic: "X" }, d: { usd: 9, logistic: "Y" } });
    expect(out.b).toEqual({ usd: 5, logistic: "X" });
    expect(out.c).toEqual({ usd: 9, logistic: "Y" });
    expect(out.e).toEqual({ usd: 5, logistic: "X" });
  });
  it("senza stime non inventa nulla", () => {
    expect(assignShipping(variants, {})).toEqual({});
  });
  it("oltre il peso massimo stimato usa la stima più alta", () => {
    expect(assignShipping([{ vid: "z", weight_g: 900 }, { vid: "a", weight_g: 100 }], { a: { usd: 5, logistic: "X" } }).z.usd).toBe(5);
  });
});

describe("isShippingStale", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  it("mancante o più vecchia di 7 giorni", () => {
    expect(isShippingStale(null, now)).toBe(true);
    expect(isShippingStale("2026-12-07T12:00:00Z", now)).toBe(false);
    expect(isShippingStale("2026-11-30T12:00:00Z", now)).toBe(true);
  });
});
