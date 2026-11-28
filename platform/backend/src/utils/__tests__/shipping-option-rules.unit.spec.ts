import {
  normalizeRuleValue,
  normalizeShippingOptionRules,
} from "../shipping-option-rules";

describe("normalizeRuleValue", () => {
  it.each([
    ['"true"', "true"],
    ["true", "true"],
    ['"false"', "false"],
    ['""', ""],
  ])("normalizza %p in %p", (input, expected) => {
    expect(normalizeRuleValue(input)).toBe(expected);
  });

  it("normalizza ogni elemento di un array", () => {
    expect(normalizeRuleValue(['"it"', "fr"])).toEqual(["it", "fr"]);
  });
});

describe("normalizeShippingOptionRules", () => {
  it("segnala il cambiamento quando una regola ha virgolette doppie", () => {
    const result = normalizeShippingOptionRules([
      { attribute: "enabled_in_store", operator: "eq", value: '"true"' },
      { attribute: "is_return", operator: "eq", value: "false" },
    ]);

    expect(result.changed).toBe(true);
    expect(result.rules).toEqual([
      { attribute: "enabled_in_store", operator: "eq", value: "true" },
      { attribute: "is_return", operator: "eq", value: "false" },
    ]);
  });

  it("non segnala cambiamenti su regole già corrette", () => {
    const rules = [{ attribute: "enabled_in_store", operator: "eq", value: "true" }];
    expect(normalizeShippingOptionRules(rules)).toEqual({ changed: false, rules });
  });
});
