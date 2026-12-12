import { countryFlag, countryName, deliveryEstimate, shipsFrom, summarizeWarehouses } from "../cj/warehouse-origin";

describe("summarizeWarehouses", () => {
  it("somma le varianti per paese e scarta i magazzini vuoti", () => {
    const result = summarizeWarehouses({
      v1: [
        { countryCode: "CN", totalInventory: 100 },
        { countryCode: "us", totalInventory: 5 },
        { countryCode: "DE", totalInventory: 0 },
      ],
      v2: [{ countryCode: "CN", totalInventory: 50 }],
      v3: null,
    });
    expect(result).toEqual([
      { country_code: "CN", stock: 150 },
      { country_code: "US", stock: 5 },
    ]);
  });
});

describe("shipsFrom", () => {
  it("preferisce l'Italia, poi un paese UE, poi il più fornito", () => {
    expect(shipsFrom([{ country_code: "CN", stock: 900 }, { country_code: "IT", stock: 1 }])).toBe("IT");
    expect(shipsFrom([{ country_code: "CN", stock: 900 }, { country_code: "US", stock: 50 }, { country_code: "DE", stock: 3 }])).toBe("DE");
    expect(shipsFrom([{ country_code: "CN", stock: 900 }, { country_code: "US", stock: 50 }])).toBe("CN");
  });
  it("null senza merce", () => {
    expect(shipsFrom([])).toBeNull();
  });
});

describe("etichette", () => {
  it("nome, bandiera e consegna", () => {
    expect(countryName("cn")).toBe("Cina");
    expect(countryName("ZZ")).toBe("ZZ");
    expect(countryFlag("CN")).toBe("🇨🇳");
    expect(countryFlag("x")).toBe("");
    expect(deliveryEstimate("DE")).toContain("senza dogana");
    expect(deliveryEstimate("CN")).toBe("10–20 giorni");
  });
});
