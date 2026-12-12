import { DEFAULT_STORE_FLAGS, mergeStoreFlags, normalizeStoreFlags, publicStoreFlags } from "../store-settings";

describe("normalizeStoreFlags", () => {
  it("usa i predefiniti per valori mancanti o sbagliati", () => {
    expect(normalizeStoreFlags(undefined)).toEqual(DEFAULT_STORE_FLAGS);
    expect(normalizeStoreFlags({ offer_badges: "no", margin_protection: false })).toEqual({
      ...DEFAULT_STORE_FLAGS,
      margin_protection: false,
    });
  });
  it("ignora chiavi sconosciute", () => {
    expect(normalizeStoreFlags({ foo: true })).not.toHaveProperty("foo");
  });
});

describe("mergeStoreFlags", () => {
  it("applica solo chiavi note e booleane", () => {
    const next = mergeStoreFlags(DEFAULT_STORE_FLAGS, { bundles_enabled: false, offer_badges: 1, x: false });
    expect(next).toEqual({ ...DEFAULT_STORE_FLAGS, bundles_enabled: false });
  });
});

describe("publicStoreFlags", () => {
  it("espone solo gli interruttori pubblici (mai la protezione margini)", () => {
    const flags = publicStoreFlags({ ...DEFAULT_STORE_FLAGS, offer_badges: false });
    expect(flags).toEqual({ cart_drawer_promo_code: true, offer_badges: false, bundles_enabled: true });
    expect(flags).not.toHaveProperty("margin_protection");
  });
});
