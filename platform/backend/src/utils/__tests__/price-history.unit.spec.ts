import { historyKey, lowestPriorPrice, pricesToRecord, productLowestPrior } from "../price-history";

const day = (n: number) => new Date(Date.UTC(2026, 10, 1) + n * 24 * 60 * 60 * 1000);

describe("pricesToRecord", () => {
  it("registra solo prezzi nuovi o cambiati", () => {
    const last = new Map([
      [historyKey("v1", "eur"), { amount: 999, price_list_id: null }],
      [historyKey("v2", "eur"), { amount: 50, price_list_id: null }],
    ]);
    const result = pricesToRecord(
      [
        { variant_id: "v1", currency_code: "EUR", amount: 999, price_list_id: null },
        { variant_id: "v2", currency_code: "eur", amount: 40, price_list_id: "plist_1" },
        { variant_id: "v3", currency_code: "eur", amount: 10, price_list_id: null },
      ],
      last
    );
    expect(result.map((r) => r.variant_id)).toEqual(["v2", "v3"]);
  });
});

describe("lowestPriorPrice (Omnibus)", () => {
  it("prezzo più basso nei 30 giorni prima della riduzione attuale", () => {
    const records = [
      { amount: 100, recorded_at: day(0) },
      { amount: 90, recorded_at: day(10) },
      { amount: 100, recorded_at: day(20) },
      { amount: 70, recorded_at: day(35) }, // saldo attuale
    ];
    // finestra [giorno 5, giorno 35): in vigore 100 (dal giorno 0), poi 90, poi 100 → 90
    expect(lowestPriorPrice(records)).toBe(90);
  });

  it("considera il prezzo in vigore all'inizio della finestra", () => {
    expect(lowestPriorPrice([{ amount: 120, recorded_at: day(0) }, { amount: 80, recorded_at: day(60) }])).toBe(120);
  });

  it("ignora i prezzi più vecchi della finestra già sostituiti", () => {
    const records = [
      { amount: 50, recorded_at: day(0) },
      { amount: 100, recorded_at: day(5) },
      { amount: 80, recorded_at: day(50) },
    ];
    expect(lowestPriorPrice(records)).toBe(100);
  });

  it("senza storia precedente non c'è riferimento", () => {
    expect(lowestPriorPrice([{ amount: 80, recorded_at: day(0) }])).toBeNull();
    expect(lowestPriorPrice([])).toBeNull();
  });
});

describe("productLowestPrior", () => {
  it("usa la variante oggi più economica", () => {
    const history = new Map([
      ["a", [{ amount: 100, recorded_at: day(0) }, { amount: 80, recorded_at: day(40) }]],
      ["b", [{ amount: 50, recorded_at: day(0) }, { amount: 40, recorded_at: day(40) }]],
      ["c", []],
    ]);
    expect(productLowestPrior(["a", "b", "c"], history)).toBe(50);
    expect(productLowestPrior(["c"], history)).toBeNull();
  });
});
