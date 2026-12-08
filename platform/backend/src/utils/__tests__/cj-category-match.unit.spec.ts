import { categoryTokens, suggestCategory } from "../cj/category-match";

const categories = [
  { id: "animali", name: "Animali", handle: "animali", is_leaf: false },
  { id: "ciotole", name: "Ciotole", handle: "ciotole", is_leaf: true, parent_name: "Animali" },
  { id: "guinzagli", name: "Guinzagli e collari", handle: "guinzagli", is_leaf: true, parent_name: "Animali" },
  { id: "laptops", name: "Laptops", handle: "laptops", is_leaf: true },
  { id: "accessories", name: "Accessories", handle: "accessories", is_leaf: true },
];

describe("suggestCategory", () => {
  it("abbina la categoria CJ inglese a quella italiana più specifica", () => {
    expect(suggestCategory("Pet Supplies / Pet Bowls & Feeders", categories)).toMatchObject({ id: "ciotole" });
    expect(suggestCategory("Dog Leashes", categories)).toMatchObject({ id: "guinzagli" });
    expect(suggestCategory("Computer & Office > Laptops", categories)).toMatchObject({ id: "laptops" });
  });

  it("non sceglie nulla se nessuna categoria è abbastanza simile", () => {
    expect(suggestCategory("Women's Clothing / Dresses", categories)).toBeNull();
    expect(suggestCategory("", categories)).toBeNull();
    expect(suggestCategory("Pet Bowls", [])).toBeNull();
  });

  it("ignora parole generiche come accessories o supplies", () => {
    expect(suggestCategory("Phone Accessories", categories)).toBeNull();
  });

  it("a parità di punteggio preferisce la categoria foglia", () => {
    const tie = [
      { id: "padre", name: "Ciotole", is_leaf: false },
      { id: "foglia", name: "Ciotole", is_leaf: true },
    ];
    expect(suggestCategory("Pet Bowls", tie)?.id).toBe("foglia");
  });
});

describe("categoryTokens", () => {
  it("riporta inglese e italiano alla stessa forma", () => {
    expect([...categoryTokens("Bowls")]).toEqual(["bowl"]);
    expect([...categoryTokens("Ciotole per cani")]).toEqual(["bowl", "dog"]);
  });
});
